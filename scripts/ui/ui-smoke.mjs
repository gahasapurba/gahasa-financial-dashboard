// Uji UI lokal tanpa login: layar kunci, tidak ada request data sebelum login,
// login salah ditolak, tampilan desktop & ponsel. TIDAK menulis data.
//
//   npm i --no-save puppeteer-core
//   node scripts/ui/ui-smoke.mjs [folder-screenshot]
//
// Chrome: CHROME_PATH=... atau Chromium Playwright di ~/Library/Caches/ms-playwright.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const PORT = 5189;
const URL = `http://localhost:${PORT}/`;
const outDir = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'gf-ui-'));
fs.mkdirSync(outDir, { recursive: true });

function findChrome() {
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

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopVite = () => { try { process.kill(-vite.pid); } catch { /* sudah mati */ } };

let browser;
try {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(URL)).ok) break; } catch { /* belum siap */ }
    await new Promise(r => setTimeout(r, 250));
  }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });

  // --- Desktop ---
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 900 });
  const restCalls = [];
  const pageErrors = [];
  page.on('request', r => { if (r.url().includes('/rest/v1/')) restCalls.push(r.url()); });
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.goto(URL, { waitUntil: 'networkidle0' });

  ok('lock screen shown', !!(await page.$('input[type=email]')) && !!(await page.$('input[autocomplete=current-password]')));
  ok('no data requests before login', restCalls.length === 0, restCalls.slice(0, 2).join(' '));
  const bodyText = await page.evaluate(() => document.body.innerText);
  ok('no rupiah figures rendered behind lock', !/Rp\s?\d{2,}/.test(bodyText.replace(/Rp0/g, '')), '');
  await page.screenshot({ path: path.join(outDir, 'login-desktop.png') });

  await page.type('input[type=email]', 'uji-otomatis@example.invalid');
  await page.type('input[autocomplete=current-password]', 'salah-sekali-123');
  await page.click('button[type=submit]');
  await page.waitForFunction(() => /salah|gagal|percobaan/i.test(document.body.innerText), { timeout: 15000 }).catch(() => {});
  const after = await page.evaluate(() => document.body.innerText);
  ok('wrong login rejected with message', /Email atau password salah|Terlalu banyak percobaan/i.test(after));
  ok('still locked after wrong login', !!(await page.$('input[type=email]')));
  ok('no data requests after wrong login', restCalls.length === 0);

  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /Lupa password/.test(b.textContent))?.click());
  await new Promise(r => setTimeout(r, 300));
  ok('forgot-password opens OTP form', /Kirim kode/.test(await page.evaluate(() => document.body.innerText)));
  ok('no page errors', pageErrors.length === 0, pageErrors.join(' | '));

  // --- Ponsel (iPhone Pro Max) ---
  const m = await browser.newPage();
  await m.setViewport({ width: 430, height: 932, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await m.goto(URL, { waitUntil: 'networkidle0' });
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('mobile: no horizontal overflow', overflow <= 0, `overflow=${overflow}px`);
  await m.screenshot({ path: path.join(outDir, 'login-mobile.png') });

  console.log(`\nScreenshot: ${outDir}`);
} catch (err) {
  fail++;
  console.error('ERROR', err);
} finally {
  if (browser) await browser.close();
  stopVite();
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
