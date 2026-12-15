import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VS_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(VS_ROOT, '..');
const CLIPS_DIR = path.join(VS_ROOT, 'public', 'media', 'clips');
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG_BIN = process.env.FFMPEG_BIN || 'ffmpeg';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`HTTP server did not respond at ${url}`);
}

const CURSOR_INIT_SCRIPT = () => {
  window.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      #demo-cursor {
        position: fixed;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.94);
        background: rgba(99, 120, 255, 0.25);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.50);
        pointer-events: none;
        z-index: 999999;
        transform: translate(-50%, -50%) scale(1);
        transition: transform 0.08s ease, background 0.10s ease;
        left: -100px;
        top: -100px;
      }
      #demo-cursor.down {
        transform: translate(-50%, -50%) scale(0.76);
        background: rgba(99, 120, 255, 0.60);
        border-color: #ffffff;
      }
    `;
    document.head.appendChild(style);
    const cur = document.createElement('div');
    cur.id = 'demo-cursor';
    document.body.appendChild(cur);
    window.addEventListener('mousemove', (e) => {
      cur.style.left = `${e.clientX}px`;
      cur.style.top = `${e.clientY}px`;
    }, true);
    window.addEventListener('mousedown', () => cur.classList.add('down'), true);
    window.addEventListener('mouseup', () => cur.classList.remove('down'), true);
  });
};

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

class ClipEncoder {
  constructor(page, outPath) {
    this.page = page;
    this.outPath = outPath;
    this.frames = 0;
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    this.ff = spawn(
      FFMPEG_BIN,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-r', '30',
        '-i', '-',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '18',
        '-movflags', '+faststart',
        outPath,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );
    this.stderr = '';
    this.ff.stderr.on('data', (d) => { this.stderr += d.toString(); });
  }

  async snap(repeat = 1) {
    const buf = await this.page.screenshot({ type: 'jpeg', quality: 92 });
    for (let i = 0; i < repeat; i++) {
      this.ff.stdin.write(buf);
      this.frames += 1;
    }
  }

  async move(x0, y0, x1, y1, steps = 14) {
    for (let i = 0; i <= steps; i++) {
      const t = easeInOut(i / steps);
      await this.page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      await this.snap(1);
    }
  }

  async drag(x0, y0, x1, y1, steps = 28, settleFrames = 6) {
    await this.page.mouse.move(x0, y0);
    await this.snap(2);
    await this.page.mouse.down();
    await this.snap(2);
    for (let i = 1; i <= steps; i++) {
      const t = easeInOut(i / steps);
      await this.page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      await this.snap(1);
    }
    await this.page.mouse.up();
    // Wait a moment so WASM 180ms settle upgrades back to HQ before snapping crisp frames
    await this.page.waitForTimeout(230);
    await this.snap(settleFrames);
  }

  async hold(frames, stepWaitMs = 0) {
    if (stepWaitMs > 0) await this.page.waitForTimeout(stepWaitMs);
    const buf = await this.page.screenshot({ type: 'jpeg', quality: 92 });
    for (let i = 0; i < frames; i++) {
      this.ff.stdin.write(buf);
      this.frames += 1;
    }
  }

  async finish() {
    this.ff.stdin.end();
    await new Promise((resolve, reject) => {
      this.ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with ${code}:\n${this.stderr}`));
      });
    });
    console.log(`Saved ${this.outPath} (${this.frames} frames @ 30fps = ${(this.frames / 30).toFixed(2)}s)`);
  }
}

async function centerOf(page, selector) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`Missing element for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

async function openCleanPage(browser, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(CURSOR_INIT_SCRIPT);
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()}`));

  await page.goto(`${baseUrl}/src/web/index.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => {
      const el = document.getElementById('stat-quality-txt');
      return el && el.textContent && el.textContent.includes('高清');
    },
    null,
    { timeout: 25000 }
  );
  await page.waitForTimeout(300);
  return { context, page, errors };
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: REPO_ROOT,
    stdio: 'ignore',
  });

  let browser;
  try {
    await waitForServer(`${baseUrl}/src/web/index.html`);
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    // 1. Tab 1: 3D Stage (Orbit + Light Drag + X-Ray Split + Normal X-Ray) ~ 390 frames (13s)
    {
      const { context, page, errors } = await openCleanPage(browser, baseUrl);
      const enc = new ClipEncoder(page, path.join(CLIPS_DIR, 'tab1_stage.mp4'));
      const vp = await centerOf(page, '#viewport');

      await enc.hold(18);
      await enc.move(vp.x - 160, vp.y + 40, vp.x - 40, vp.y, 12);
      await enc.drag(vp.x - 40, vp.y, vp.x + 150, vp.y - 24, 30, 14);

      const lbtn = await centerOf(page, '#btn-light-mode');
      await enc.move(vp.x + 150, vp.y - 24, lbtn.x, lbtn.y, 14);
      await page.mouse.click(lbtn.x, lbtn.y);
      await enc.hold(6, 120);
      await enc.drag(vp.x - 120, vp.y - 40, vp.x + 140, vp.y + 50, 32, 14);
      await page.mouse.click(lbtn.x, lbtn.y);
      await enc.hold(6, 120);

      const xbtn = await centerOf(page, '#btn-xray');
      await enc.move(lbtn.x, lbtn.y, xbtn.x, xbtn.y, 12);
      await page.mouse.click(xbtn.x, xbtn.y);
      await enc.hold(18, 350);

      const stageBox = (await centerOf(page, '#viewport-stage')).box;
      const divY = stageBox.y + stageBox.height * 0.48;
      const divMidX = stageBox.x + stageBox.width * 0.50;
      const divLeftX = stageBox.x + stageBox.width * 0.24;
      const divRightX = stageBox.x + stageBox.width * 0.76;
      await enc.drag(divMidX, divY, divLeftX, divY, 22, 8);
      await enc.drag(divLeftX, divY, divRightX, divY, 32, 10);

      const nbtn = await centerOf(page, '[data-xray-pass="normal"]');
      await enc.move(divRightX, divY, nbtn.x, nbtn.y, 14);
      await page.mouse.click(nbtn.x, nbtn.y);
      await enc.hold(18, 350);
      await enc.drag(divRightX, divY, divMidX, divY, 24, 24);
      await enc.finish();
      await context.close();
      if (errors.length) throw new Error(errors.join('\n'));
    }

    // 2. Tab 2: Split-Curtain Lab ~ 320 frames (~10.7s)
    {
      const { context, page, errors } = await openCleanPage(browser, baseUrl);
      const enc = new ClipEncoder(page, path.join(CLIPS_DIR, 'tab2_lab.mp4'));
      const labTab = await centerOf(page, '.tab-btn[data-tab="lab"]');
      await page.mouse.move(labTab.x, labTab.y);
      await page.mouse.click(labTab.x, labTab.y);
      await page.waitForTimeout(600);
      await enc.hold(18);

      const cs = (await centerOf(page, '#curtain-stage')).box;
      const cy = cs.y + cs.height * 0.5;
      await enc.drag(cs.x + cs.width * 0.5, cy, cs.x + cs.width * 0.16, cy, 28, 12);
      await enc.drag(cs.x + cs.width * 0.16, cy, cs.x + cs.width * 0.84, cy, 38, 12);
      await enc.drag(cs.x + cs.width * 0.84, cy, cs.x + cs.width * 0.48, cy, 24, 12);

      const secondPreset = page.locator('#lab-presets button').nth(1);
      const spBox = await secondPreset.boundingBox();
      if (spBox) {
        await enc.move(cs.x + cs.width * 0.48, cy, spBox.x + spBox.width / 2, spBox.y + spBox.height / 2, 16);
        await page.mouse.click(spBox.x + spBox.width / 2, spBox.y + spBox.height / 2);
        await page.waitForTimeout(450);
        await enc.hold(14);
        await enc.drag(cs.x + cs.width * 0.48, cy, cs.x + cs.width * 0.22, cy, 24, 10);
        await enc.drag(cs.x + cs.width * 0.22, cy, cs.x + cs.width * 0.72, cy, 30, 26);
      }
      await enc.finish();
      await context.close();
      if (errors.length) throw new Error(errors.join('\n'));
    }

    // 3. Tab 3: Analytics Dashboard ~ 320 frames (~10.7s)
    {
      const { context, page, errors } = await openCleanPage(browser, baseUrl);
      const enc = new ClipEncoder(page, path.join(CLIPS_DIR, 'tab3_analytics.mp4'));
      const anaTab = await centerOf(page, '.tab-btn[data-tab="analytics"]');
      await page.mouse.move(anaTab.x, anaTab.y);
      await page.mouse.click(anaTab.x, anaTab.y);
      await page.waitForTimeout(700);
      await enc.hold(24);

      const targets = [
        'helmet_remesh_matched_raw',
        'helmet_remesh_coarse_uvproj',
        'helmet_qem_matched',
      ];
      let prevX = anaTab.x;
      let prevY = anaTab.y;
      for (const modelKey of targets) {
        const pt = page.locator(`.scatter-pt[data-model="${modelKey}"]`);
        const box = await pt.boundingBox();
        if (box) {
          const tx = box.x + box.width * 0.35;
          const ty = box.y + box.height * 0.55;
          await enc.move(prevX, prevY, tx, ty, 20);
          prevX = tx;
          prevY = ty;
          await enc.hold(42, 180);
        }
      }

      // Smoothly scroll down inside analytics tab to showcase UV & CPU tracks + ledger
      for (let s = 1; s <= 24; s++) {
        const top = Math.round(390 * easeInOut(s / 24));
        await page.evaluate((y) => {
          document.getElementById('tab-analytics')?.scrollTo(0, y);
        }, top);
        await enc.snap(1);
      }
      await enc.hold(48);
      await enc.finish();
      await context.close();
      if (errors.length) throw new Error(errors.join('\n'));
    }
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
