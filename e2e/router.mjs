// Uji navigasi (React Router) dengan sesi & Supabase tiruan:
// link langsung, Back/Forward, periode di URL, path tak dikenal. Tidak menyentuh produksi.
//   node e2e/router.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { installMock, MOCK_PATH } from './mock-supabase.mjs';

const PORT = 5193;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };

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

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  const page = await browser.newPage();
  await page.emulateTimezone('Asia/Jakarta');
  await page.setViewport({ width: 1366, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await installMock(page, { loggedIn: true });

  const active = () => page.evaluate(() => document.querySelector('.desktop-tab-bar .btn-primary')?.textContent?.trim() || '');
  const go = async (url) => { await page.goto(ORIGIN + url, { waitUntil: 'networkidle0' }); await sleep(200); };

  await go('/aset');
  ok('link langsung /aset', /Portofolio Aset/.test(await active()));
  await go('/transaksi');
  ok('link langsung /transaksi', /Spending Tracker/.test(await active()));
  await go('/diagram?tahun=2025&bulan=3');
  ok('periode dari URL (tahun)', (await page.$eval('header select', s => s.value)) === '2025');
  ok('periode dari URL (bulan)', (await page.$$eval('header select', s => s[1].value)) === '3');
  await page.evaluate(() => [...document.querySelectorAll('.desktop-tab-bar a')].find(a => /Budgeting/.test(a.textContent)).click());
  await sleep(300);
  ok('periode ikut terbawa saat pindah tab', page.url().endsWith('/budget?tahun=2025&bulan=3'), page.url());
  await page.goBack(); await sleep(300);
  ok('Back kembali ke /diagram', page.url().includes('/diagram') && /Diagram/.test(await active()), page.url());
  await page.goForward(); await sleep(300);
  ok('Forward ke /budget', page.url().includes('/budget'), page.url());
  await page.select('header select', '2026');
  await sleep(300);
  ok('periode default tidak ditulis ke URL', !page.url().includes('tahun='), page.url());
  await go('/tidak-ada');
  ok('path tak dikenal → dasbor', new URL(page.url()).pathname === '/' && /Dashboard/.test(await active()), page.url());
  ok('tidak ada error halaman', errors.length === 0, errors.join(' | '));
} catch (err) {
  fail++;
  console.error('ERROR', err);
} finally {
  if (browser) await browser.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
