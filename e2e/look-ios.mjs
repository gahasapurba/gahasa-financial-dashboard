// Tampilan iPhone di mesin WebKit (Safari) — terang & gelap, data sintetis, Supabase tiruan.
// Chrome (npm run look) tidak menangkap perilaku khusus Safari, mis. <input type="date|time">
// yang punya lebar minimum bawaan dan keluar dari kartunya.
//   npx playwright install webkit     (sekali)
//   node e2e/look-ios.mjs <folder>    → PNG per layar + laporan masalah tata letak; exit 1 bila ada
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { webkit } from 'playwright';
import { installMock, MOCK_PATH } from './mock-supabase.mjs';

const [outDir] = process.argv.slice(2);
if (!outDir) { console.error('Pakai: node e2e/look-ios.mjs <folder>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const PORT = 5196;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// iPhone 17 Pro Max (perangkat pemilik)
const IPHONE = { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' };

/** Adapter: installMock ditulis untuk Puppeteer; ini membuat halaman Playwright berperilaku sama. */
function puppeteerLike(page) {
  return {
    evaluateOnNewDocument: (fn, ...args) => page.addInitScript({ content: `(${fn})(...${JSON.stringify(args)})` }),
    setRequestInterception: async () => {},
    on: (event, handler) => {
      if (event !== 'request') return page.on(event, handler);
      return page.route('**/*', (route) => {
        const r = route.request();
        return handler({
          url: () => r.url(), method: () => r.method(), postData: () => r.postData(), headers: () => r.headers(),
          respond: ({ status, contentType, headers, body }) => route.fulfill({ status, contentType, headers, body }),
          continue: () => route.continue(), abort: () => route.abort('blockedbyclient'),
        });
      });
    },
  };
}

async function clickText(page, selector, re) {
  const ok = await page.evaluate(([sel, src]) => {
    const r = new RegExp(src, 'i');
    const el = [...document.querySelectorAll(sel)].find(e => r.test(e.textContent || '') || r.test(e.getAttribute('aria-label') || ''));
    if (el) { el.click(); return true; }
    return false;
  }, [selector, re.source]);
  if (!ok) throw new Error(`tidak ketemu ${selector} ${re}`);
  await sleep(350);
}
const openAi = async (p) => { await clickText(p, '.gf-fab', /.*/); await clickText(p, '.gf-dialog button', /AI Chat/); };
const openAdd = async (p) => { await clickText(p, '.gf-fab', /.*/); await clickText(p, '.gf-dialog button', /Catat pengeluaran/); };
const AI_TEXT = 'Kopi susu 28rb jago jam 09:15\nGrab ke kantor 23.500 jago';

const SCREENS = [
  { name: 'ringkasan', route: '/' },
  { name: 'diagram', route: '/diagram' },
  { name: 'transaksi', route: '/transaksi' },
  { name: 'budget', route: '/budget' },
  { name: 'aset', route: '/aset' },
  { name: 'ai-chat', route: '/', act: async (p) => { await openAi(p); await p.fill('textarea', AI_TEXT); await sleep(300); } },
  { name: 'ai-chat-tersimpan', route: '/', act: async (p) => { await openAi(p); await p.fill('textarea', AI_TEXT); await sleep(300); await clickText(p, '.gf-dialog button', /^\s*Simpan/); await sleep(600); } },
  { name: 'catat', route: '/', act: async (p) => { await openAdd(p); await p.fill('input[name="amount"]', '45000'); } },
];

/** Masalah tata letak di layar saat ini (dijalankan di halaman). */
function audit() {
  const out = [];
  const vw = document.documentElement.clientWidth;
  const de = document.documentElement;
  if (de.scrollWidth > vw + 1) out.push(`halaman bisa digeser horizontal (${de.scrollWidth}px > ${vw}px)`);
  const label = (el) => (el.getAttribute('aria-label') || el.id || el.name || el.className?.toString().split(' ')[0] || el.tagName).toString().slice(0, 40);
  for (const el of (document.querySelector('.gf-dialog') || document.body).querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.gf-sr')) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    if (r.right > vw + 1 || r.left < -1) out.push(`keluar layar: <${el.tagName.toLowerCase()}> ${label(el)} (${Math.round(r.left)}–${Math.round(r.right)})`);
  }
  // Isi halaman tidak boleh menempel tepi layar (ponsel butuh jarak tepi ≥ 8px)
  if (!document.querySelector('.gf-dialog')) {
    for (const el of document.querySelectorAll('.gf-main > *, .gf-card, .gf-hero, .gf-header-row > *, .gf-period > *')) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || getComputedStyle(el).display === 'none' || el.classList.contains('gf-sr')) continue;
      if (r.left < 8 || r.right > vw - 8) out.push(`menempel tepi layar: ${label(el)} (kiri ${Math.round(r.left)}px, kanan ${Math.round(vw - r.right)}px)`);
    }
  }
  // Kontrol isian keluar dari kartu/dialog/kolomnya
  for (const el of document.querySelectorAll('input, select, textarea')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 1) continue;
    const box = el.closest('.gf-field, .gf-pocket, .gf-card, .gf-dialog-body');
    if (!box) continue;
    const b = box.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(box).paddingRight) || 0;
    if (r.right > b.right - (box.classList.contains('gf-field') ? 0 : pad) + 1) out.push(`kolom keluar dari kotaknya: ${el.type || el.tagName.toLowerCase()} ${label(el)} (+${Math.round(r.right - b.right + (box.classList.contains('gf-field') ? 0 : pad))}px)`);
  }
  // Kolom isian bersebelahan yang menempel (< 6px) dalam satu baris (tombol ikon sengaja berdempetan)
  const scope = document.querySelector('.gf-dialog') || document;
  const ctrls = [...scope.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.gf-sr'); });
  for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
    const a = ctrls[i].getBoundingClientRect(), b = ctrls[j].getBoundingClientRect();
    const sameRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.6;
    if (!sameRow || ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue;
    const gapX = Math.max(b.left - a.right, a.left - b.right);
    if (gapX < 6 && gapX > -Math.min(a.width, b.width) * 0.5) out.push(`menempel (${Math.round(gapX)}px): ${label(ctrls[i])} ↔ ${label(ctrls[j])}`);
  }
  return [...new Set(out)];
}

const vite = spawn(path.join('node_modules', '.bin', 'vite'), ['--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
  env: { ...process.env, VITE_SUPABASE_URL: ORIGIN + MOCK_PATH, VITE_SUPABASE_ANON_KEY: 'anon-uji' },
});
let browser;
let total = 0;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* belum siap */ } await sleep(250); }
  browser = await webkit.launch();
  for (const theme of ['light', 'dark']) {
    for (const s of SCREENS) {
      const ctx = await browser.newContext({ ...IPHONE, colorScheme: theme, timezoneId: 'Asia/Jakarta' });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript((t) => { localStorage.setItem('gf_theme_choice', t); sessionStorage.setItem('gahasa_finance_privacy_unlocked', 'true'); }, theme);
      await installMock(puppeteerLike(page), { loggedIn: true });
      await page.goto(ORIGIN + s.route, { waitUntil: 'networkidle' });
      await sleep(400);
      if (s.act) await s.act(page);
      const problems = [...(await page.evaluate(audit)), ...errors.map(e => `error JS: ${e}`)];
      await page.screenshot({ path: path.join(outDir, `${s.name}-ios-${theme}.png`), fullPage: !s.act });
      total += problems.length;
      console.log(`${problems.length ? '✗' : '✓'} ${s.name} (${theme})${problems.length ? '' : ''}`);
      problems.forEach(p => console.log(`    - ${p}`));
      await ctx.close();
    }
  }
} catch (err) {
  console.error('[GAGAL]', err.message);
  total++;
} finally {
  await browser?.close();
  try { process.kill(-vite.pid); } catch { /* sudah mati */ }
}
console.log(`\n${total ? `${total} masalah tata letak` : 'Semua layar rapi'} · gambar di ${outDir}`);
process.exit(total ? 1 : 0);
