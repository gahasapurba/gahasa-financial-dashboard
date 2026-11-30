// Buat ikon PWA (PNG) dari logo SVG. Jalankan ulang bila logo berubah:
//   node scripts/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { findChrome } from '../e2e/chrome.mjs';

const out = path.resolve('public/icons');
fs.mkdirSync(out, { recursive: true });

// any: sudut membulat; maskable: latar penuh + logo di zona aman 80%.
const mark = (size, maskable) => `<!doctype html><html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#0e7a5f"/></linearGradient></defs>
  ${maskable ? '<rect width="64" height="64" fill="url(#g)"/>' : '<rect width="64" height="64" rx="14" fill="url(#g)"/>'}
  <g transform="${maskable ? 'translate(32 32) scale(0.72) translate(-32 -32)' : ''}">
    <path d="M44 24.5A13 13 0 1 0 45 36H33" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg></body></html>`;

const ICONS = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true], // iOS menambahkan sudut sendiri
];

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
try {
  for (const [name, size, maskable] of ICONS) {
    const page = await browser.newPage();
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(mark(size, maskable));
    await page.screenshot({ path: path.join(out, name), omitBackground: !maskable, clip: { x: 0, y: 0, width: size, height: size } });
    await page.close();
    console.log('✓', name);
  }
} finally {
  await browser.close();
}
