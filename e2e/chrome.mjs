import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Chrome sistem, CHROME_PATH, atau Chromium Playwright. */
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const sys = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(sys)) return sys;
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  for (const d of (fs.existsSync(base) ? fs.readdirSync(base) : []).filter(d => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const p = path.join(base, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome tidak ditemukan. Set CHROME_PATH.');
}
