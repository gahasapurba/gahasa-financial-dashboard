// Screenshot mockup Fase 3: 3 konsep × terang/gelap × web/ponsel.
//   node docs/design/fase3/shoot.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const dir = path.dirname(fileURLToPath(import.meta.url));
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const sys = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(sys)) return sys;
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  for (const d of fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const p = path.join(base, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome tidak ditemukan');
}

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
try {
  for (const concept of ['A', 'B', 'C']) {
    for (const theme of ['light', 'dark']) {
      for (const [device, vp] of [['web', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['hp', { width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
        const page = await browser.newPage();
        await page.setViewport(vp);
        await page.goto(`file://${dir}/mockup.html?concept=${concept}&theme=${theme}`, { waitUntil: 'networkidle0' });
        await page.evaluate(() => document.fonts.ready);
        // Screenshot satu halaman penuh menggambar elemen `fixed` di posisi layar
        // pertama (menutupi konten). Untuk gambar, taruh di dasar halaman.
        if (device === 'hp') {
          await page.addStyleTag({ content: 'body{position:relative}.bottomnav{position:absolute!important;bottom:14px!important}.fab{position:absolute!important;bottom:92px!important}' });
        }
        const file = path.join(dir, `${concept}-${theme}-${device}.png`);
        await page.screenshot({ path: file, fullPage: true });
        await page.close();
        console.log('✓', path.basename(file));
      }
    }
  }
} finally {
  await browser.close();
}

// Gabungan 4 matriks per konsep: Web Terang | Web Gelap | HP Terang | HP Gelap
const LABELS = { A: 'A — Fintech Terang', B: 'B — Glass Gelap Halus', C: 'C — Buku Kas Editorial' };
const browser2 = await puppeteer.launch({ executablePath: findChrome(), headless: true });
try {
  for (const concept of ['A', 'B', 'C']) {
    const img = (f) => `file://${path.join(dir, f)}`;
    const cell = (label, f, w) => `<figure style="margin:0;width:${w}px"><figcaption>${label}</figcaption><img src="${img(f)}" style="width:${w}px;display:block;border-radius:10px;border:1px solid #d5dbe5"></figure>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;padding:32px;background:#e9edf3;font-family:'Plus Jakarta Sans',system-ui,sans-serif;width:max-content}
      h1{margin:0 0 20px;font-size:30px;color:#0f172a}
      .row{display:flex;gap:28px;align-items:flex-start}
      figcaption{font-weight:700;font-size:18px;color:#334155;margin-bottom:10px}
      </style></head><body><h1>Konsep ${LABELS[concept]}</h1><div class="row">
      ${cell('Web · Terang', `${concept}-light-web.png`, 720)}
      ${cell('Web · Gelap', `${concept}-dark-web.png`, 720)}
      ${cell('HP · Terang', `${concept}-light-hp.png`, 330)}
      ${cell('HP · Gelap', `${concept}-dark-hp.png`, 330)}
      </div></body></html>`;
    const tmp = path.join(dir, `_tmp-${concept}.html`);
    fs.writeFileSync(tmp, html);
    const page = await browser2.newPage();
    await page.setViewport({ width: 2300, height: 1000, deviceScaleFactor: 1 });
    await page.goto(`file://${tmp}`, { waitUntil: 'networkidle0' });
    const out = path.join(dir, `${concept}-4-matriks.png`);
    await page.screenshot({ path: out, fullPage: true });
    await page.close();
    fs.unlinkSync(tmp);
    console.log('✓', path.basename(out));
  }
} finally {
  await browser2.close();
}
