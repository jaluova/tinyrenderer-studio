import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';

const __dirname = dirname(fileURLToPath(import.meta.url));
const vsRoot = resolve(__dirname, '..');
const timeline = JSON.parse(readFileSync(resolve(vsRoot, 'src/v2/timeline.json'), 'utf-8'));
const outDir = resolve(vsRoot, 'out/stills');
mkdirSync(outDir, { recursive: true });

console.log('Bundling src/index.ts once for fast still extraction...');
const serveUrl = await bundle({
  entryPoint: resolve(vsRoot, 'src/index.ts'),
});

const browser = await openBrowser('chrome');
try {
  const composition = await selectComposition({
    serveUrl,
    id: 'TinyRendererDemoV2',
    puppeteerInstance: browser,
  });

  // Skip the 3 already-inspected sample shots (hook, l3_triangle, paper_alive) if desired,
  // or include all 22 new shots (44 stills: midpoint & dur-20).
  const skip = new Set(['hook', 'l3_triangle', 'paper_alive']);
  const targets = [];
  for (const s of timeline.shots) {
    if (skip.has(s.id)) continue;
    const mid = Math.floor(s.dur / 2);
    const late = Math.max(10, s.dur - 20);
    targets.push({ id: s.id, local: mid, frame: s.from + mid });
    if (late !== mid) {
      targets.push({ id: s.id, local: late, frame: s.from + late });
    }
  }

  console.log(`Rendering ${targets.length} verification stills...`);
  for (const t of targets) {
    const outPath = resolve(outDir, `${t.id}_${t.frame}.png`);
    await renderStill({
      composition,
      serveUrl,
      output: outPath,
      frame: t.frame,
      puppeteerInstance: browser,
      imageFormat: 'png',
    });
    console.log(`  ok: ${t.id}_${t.frame}.png (local ${t.local})`);
  }
} finally {
  await browser.close({ silent: true });
}
console.log('Done rendering verification stills.');
