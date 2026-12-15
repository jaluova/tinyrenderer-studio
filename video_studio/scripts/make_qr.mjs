import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, '../public/media/v2/trio/qr_cg.svg');

mkdirSync(dirname(outPath), { recursive: true });

const svg = await QRCode.toString('https://cg.alpharho.top/', {
  type: 'svg',
  margin: 1,
  color: {
    dark: '#07080B',
    light: '#FFFFFF',
  },
});

writeFileSync(outPath, svg, 'utf-8');
console.log(`Generated QR SVG: ${outPath} (${svg.length} bytes)`);
