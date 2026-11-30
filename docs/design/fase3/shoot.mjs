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
        const file = path.join(dir, `${concept}-${theme}-${device}.png`);
        await page.screenshot({ path: file, fullPage: device === 'web' });
        await page.close();
        console.log('✓', path.basename(file));
      }
    }
  }
} finally {
  await browser.close();
}
