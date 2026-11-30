import fs from 'node:fs';
import path from 'node:path';

/** Gabungkan 4 screenshot (web/hp × terang/gelap) menjadi satu PNG berlabel. */
export async function composite(browser, title, shots, outFile) {
  const cell = (label, f, w) => `<figure style="margin:0;width:${w}px"><figcaption>${label}</figcaption><img src="file://${path.resolve(f)}" style="width:${w}px;display:block;border-radius:10px;border:1px solid #cbd5e1"></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:28px;background:#e2e8f0;font-family:system-ui,sans-serif;width:max-content}h1{margin:0 0 16px;font-size:26px;color:#0f172a}.row{display:flex;gap:24px;align-items:flex-start}figcaption{font-weight:700;font-size:16px;color:#334155;margin-bottom:8px}</style>
    <h1>${title}</h1><div class="row">${cell('Web · Terang', shots['web-light'], 720)}${cell('Web · Gelap', shots['web-dark'], 720)}${cell('HP · Terang', shots['hp-light'], 330)}${cell('HP · Gelap', shots['hp-dark'], 330)}</div>`;
  const tmp = outFile.replace(/\.png$/, '.tmp.html');
  fs.writeFileSync(tmp, html);
  const page = await browser.newPage();
  await page.setViewport({ width: 2240, height: 900 });
  await page.goto(`file://${path.resolve(tmp)}`, { waitUntil: 'networkidle0' });
  await page.screenshot({ path: outFile, fullPage: true });
  await page.close();
  fs.unlinkSync(tmp);
}

export const VIEWPORTS = {
  web: { width: 1440, height: 900, deviceScaleFactor: 1 },
  hp: { width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
