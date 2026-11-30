// Terapkan tema sebelum halaman tergambar (lihat src/lib/theme.ts).
// File terpisah (bukan skrip inline) agar Content-Security-Policy tetap `script-src 'self'`.
(function () {
  var c = null;
  try { c = localStorage.getItem('gf_theme_choice'); } catch { /* storage diblokir */ }
  var t = c === 'light' || c === 'dark' ? c : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = t;
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'light' ? '#eef2f7' : '#070b14');
})();
