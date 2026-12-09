// Real Safari (not only the WebKit engine) through safaridriver / WebDriver. Read-only: opens pages, never
// signs in or submits anything. Needs a one-time `sudo safaridriver --enable` by the owner.
// Owner rule (9 Dec 2026): every change tested in Chrome and Safari, web + phone width, light + dark.
// Real Safari cannot intercept requests; WebKit runs (Playwright) cover mocked flows.
//   node e2e/safari.mjs [URL]
import { spawn } from 'node:child_process';

// Aplikasi butuh login dan Safari asli tidak bisa memakai Supabase tiruan (intersepsi jaringan), jadi di sini
// hanya layar kunci/login produksi; alur aplikasi dengan data sintetis diuji di BROWSER=webkit (e2e/*).
const CONFIG = {
  base: 'https://gahasa-financial-dashboard-app.netlify.app',
  themeKey: 'gf_theme_choice',
  contentSelector: '#root',
  errorText: 'Terjadi kesalahan|Something went wrong',
  driverPort: 4460,
  pages: [
    { name: 'layar login', url: '/', checkName: 'email + password fields', check: () => Boolean(document.querySelector('input[type=email]')) && Boolean(document.querySelector('input[type=password]')) },
    { name: 'deep link /transaksi', url: '/transaksi', checkName: 'still asks to sign in', check: () => Boolean(document.querySelector('input[type=email]')) }
  ]
};

const BASE = (process.argv[2] || CONFIG.base).replace(/\/$/, '');
const DRIVER_PORT = CONFIG.driverPort || 4458;
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || !info ? '' : ` — ${info}`}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
console.log(`browser: Safari (real, safaridriver) · ${BASE}`);

const driver = spawn('safaridriver', ['--port', String(DRIVER_PORT)], { stdio: 'ignore' });
await sleep(1500);
const W = `http://localhost:${DRIVER_PORT}`;
async function wd(method, path, body) {
  const res = await fetch(W + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (json.value && json.value.error) throw new Error(`${json.value.error}: ${json.value.message}`);
  return json.value;
}
let sid = null;
const S = (p) => `/session/${sid}${p}`;
const exec = (fn, ...args) => wd('POST', S('/execute/sync'), { script: `return (${fn.toString()}).apply(null, arguments)`, args });
const go = (url) => wd('POST', S('/url'), { url });
async function waitFor(fn, ms = 15000, ...args) { const t = Date.now(); while (Date.now() - t < ms) { if (await exec(fn, ...args).catch(() => false)) return true; await sleep(250); } return false; }
const HOOK = () => {
  if (window.__qa) return;
  window.__qa = { errors: [], csp: [] };
  window.addEventListener('error', (e) => window.__qa.errors.push(String(e.message || e.error)));
  window.addEventListener('unhandledrejection', (e) => window.__qa.errors.push('rejection: ' + String(e.reason && (e.reason.message || e.reason))));
  document.addEventListener('securitypolicyviolation', (e) => window.__qa.csp.push(`${e.effectiveDirective} ← ${e.blockedURI || 'inline'}`));
};

try {
  const session = await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  sid = session.sessionId;
  for (const [label, width] of [['web', 1440], ['phone', 390]]) {
    await wd('POST', S('/window/rect'), { width, height: 900, x: 0, y: 0 });
    for (const theme of ['light', 'dark']) {
      const tag = `${label}-${theme}`;
      console.log(`\n[${tag}]`);
      await go(BASE + CONFIG.pages[0].url);
      await exec((k, t) => { localStorage.setItem(k, t); }, CONFIG.themeKey, theme);
      let qa = { errors: [], csp: [] };
      for (const p of CONFIG.pages) {
        await go(BASE + p.url);
        await waitFor((sel) => { const el = document.querySelector(sel); return Boolean(el) && el.innerText.trim().length > 40; }, 15000, CONFIG.contentSelector);
        await exec(HOOK);
        await sleep(CONFIG.settleMs || 1200);
        const vw = await exec(() => window.innerWidth);
        const st = await exec((sel, errRe) => {
          const paint = (e) => getComputedStyle(e).backgroundColor; const raw = /rgba\(.*,\s*0\)$|transparent/.test(paint(document.body)) ? paint(document.documentElement) : paint(document.body); const bg = raw.match(/\d+/g)?.map(Number) || [255, 255, 255];
          const el = document.querySelector(sel);
          return {
            theme: document.documentElement.getAttribute('data-theme'),
            lum: +((0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255).toFixed(2),
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            text: (el?.innerText || '').trim().length,
            error: new RegExp(errRe, 'i').test(document.body.innerText)
          };
        }, CONFIG.contentSelector, CONFIG.errorText);
        if (p === CONFIG.pages[0]) check(`${label}: window width`, label === 'web' ? vw >= 1200 : vw <= 520, `innerWidth ${vw}`);
        check(`${p.name}: ${theme} theme`, st.theme === theme && (theme === 'dark' ? st.lum < 0.35 : st.lum > 0.6), JSON.stringify({ theme: st.theme, lum: st.lum }));
        check(`${p.name}: renders, no error screen, no horizontal overflow`, st.text > 40 && !st.error && st.overflow <= 1, JSON.stringify(st));
        if (p.check) { const r = await exec(p.check); check(`${p.name}: ${p.checkName}`, r === true, JSON.stringify(r)); }
        const q = (await exec(() => window.__qa)) || { errors: [], csp: [] }; // page reloaded itself (e.g. new service worker)
        qa = { errors: [...qa.errors, ...q.errors.map((e) => `${p.name}: ${e}`)], csp: [...qa.csp, ...q.csp.map((e) => `${p.name}: ${e}`)] };
      }
      check(`${tag}: no JS errors or CSP violations`, qa.errors.length === 0 && qa.csp.length === 0, JSON.stringify(qa));
    }
  }
  await exec((k) => localStorage.removeItem(k), CONFIG.themeKey).catch(() => {});
  console.log(`\nSafari ${session.capabilities?.browserVersion}`);
} finally {
  if (sid) await wd('DELETE', `/session/${sid}`).catch(() => {});
  driver.kill();
}
const failed = results.filter((r) => !r).length;
console.log(`Safari: ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
