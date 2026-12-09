# Catatan Serah-Terima Pengembangan — Gahasa Financial Dashboard

Ringkasan status perombakan agar bisa dilanjutkan dari perangkat lain atau sesi AI baru. **Tidak berisi rahasia**: kredensial hanya ada di `.env` lokal (tidak ikut Git) dan secret GitHub.

Terakhir diperbarui: 1 Desember 2026 (Fase 0–4 selesai; berikutnya Fase 5 — uji Master Checklist).

---

## 1. Cara melanjutkan

1. `git pull origin main`.
2. `.env` di root repo (tidak ikut Git): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_MGMT_TOKEN`, `BACKUP_PASSPHRASE`.
3. `npm install`, `npm run build`.
4. Uji aturan akses database & fungsi transaksi berulang (lokal, PGlite, tidak menyentuh produksi): `npm run test:rls` (43 uji).
5. `npm run typecheck` dan `npm test` (Vitest, 34 uji: rumus budget, aturan alokasi, peringatan, periode, parser AI Chat, filter/sort, tanggal lokal, xlsx/csv).
6. Uji UI (Chrome: `CHROME_PATH` atau Chromium Playwright; `puppeteer-core` sudah devDependency). Semua memakai **sesi & Supabase tiruan** (data sintetis `e2e/fixtures.mjs`, request ke `*.supabase.co` diblokir), kecuali `test:ui`:
   - `npm run test:flows` — 34 alur: masuk, PIN, catat/ubah/hapus, AI Chat, income, aset, filter, peringatan, atur alokasi, pengeluaran berulang, ekspor Excel, tema, kunci.
   - `npm run build && npm run test:pwa` — 8 cek PWA pada build produksi (installable, offline, cache tanpa data Supabase).
   - `npm run test:router` — 10 cek navigasi/URL.
   - `npm run test:a11y` — axe-core WCAG 2.1 AA, 17 skenario × terang/gelap × web/HP (target 0 pelanggaran).
   - `npm run test:ui` — layar masuk tanpa sesi (9 cek; satu percobaan login salah ke Auth produksi, tanpa menulis data).
   - `npm run look -- <folder> [rute…]` dan `node e2e/look-dialogs.mjs <folder>` — screenshot **4 matriks** (Web/HP × Terang/Gelap) per halaman/dialog. Pemilik ingin hasil desain selalu ditunjukkan dalam 4 matriks.

## 2. Tentang project

- Dasbor keuangan pribadi pemilik (single user). React 19 + Vite + TypeScript, React Router, TanStack Query, Recharts (dimuat terpisah), Supabase, Netlify (auto-deploy dari `main`).
- Produksi: https://gahasa-financial-dashboard-app.netlify.app — Supabase `grxqecmplrbgjhhxzmaz` — repo **publik** `gahasapurba/gahasa-financial-dashboard` (keputusan pemilik).
- Siklus gajian: mulai tanggal 25, periode default otomatis pindah ke bulan berikutnya (`getDefaultFinancialPeriod` di `src/lib/period.ts`).

## 3. Keputusan

| Topik | Keputusan |
|---|---|
| Alur | Sama seperti bapekkris-web / cntitapd-web: Fase 0 → 1 keamanan → 2 arsitektur → 3 redesign → 4 fitur → 5 uji master checklist → 6 rilis |
| Repo | Tetap publik → tidak boleh ada data keuangan, hash, password, PIN, atau email di kode |
| Data | Data produksi tidak boleh dihapus; migrasi aditif; bandingkan jumlah baris |
| Akses DB | Pemilik mengizinkan SQL lewat Management API |
| Backup | Tidak disimpan di laptop; diunduh hanya untuk verifikasi lalu dihapus |

## 4. Fase 0 — selesai (28 Nov 2026)

Income yang diisi "hilang" esok harinya. Penyebab: form budget mengirim kolom `notes` yang tidak ada → upsert ditolak (PGRST204) → error diabaikan → nilai hanya di localStorage, lalu tertimpa data Supabase saat dimuat ulang. Sejak seed 27 Okt tidak ada satu pun perubahan income yang tersimpan. Perbaikan: error ditampilkan, kolom `notes` ditambahkan (migrasi `20261128000000`), dan fallback ke Januari untuk bulan tanpa baris dihapus.

## 5. Fase 1 — selesai (28 Nov 2026)

- **Login Supabase Auth** (email + password). "Lupa password" = OTP email → otomatis login → buat password baru (min. 8). Pendaftaran akun baru dimatikan.
- **RLS khusus pemilik** (migrasi `20261128010000`): tabel `app_owners` + fungsi `is_app_owner()`; anon dicabut haknya; akun lain tidak melihat apa pun. Diverifikasi di produksi: semua akses anon → `42501`.
- **Tanpa data di bundle/repo**: `seedData.json` & `seed_data.sql` dikeluarkan dari repo (salinan lokal di `../_catatan-pribadi/gahasa-finance/`, di luar Git). Angka statis (tabungan 2024/2025, total tabungan tahun berjalan, saldo awal kantong, target net worth) pindah ke `settings.finance_profile`.
- **Tidak ada cadangan localStorage**: semua baca/tulis ke Supabase; error ditampilkan.
- **PIN Hide/View** tetap ada (hanya tampilan); hash di `settings`, terbaca setelah login.
- `supabase_schema.sql` tidak lagi berisi `DROP TABLE`.
- **Backup harian terenkripsi** (`.github/workflows/daily-backup.yml`, 02:00 WIB, AES-256 + PBKDF2, secret `BACKUP_PASSPHRASE` & `SUPABASE_MGMT_TOKEN`). Membuka: `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -pass env:BACKUP_PASSPHRASE -in <file>.json.enc`.

Baseline produksi (28 Nov 2026): budgeting 12, transactions 1385, assets 13, categories 10, settings 4 (termasuk `finance_profile`), app_owners 1.

## 6. Fase 2 — Arsitektur — selesai (30 Nov 2026)

- **TypeScript** strict + allowJs (`npm run typecheck`, `build` = `tsc && vite build`). Tipe tabel `src/types/database.ts`; regenerate setiap skema berubah:
  `curl -s "https://api.supabase.com/v1/projects/grxqecmplrbgjhhxzmaz/types/typescript?included_schemas=public" -H "Authorization: Bearer $SUPABASE_MGMT_TOKEN" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).types))' > src/types/database.ts`
- **React Router**: `/` dasbor, `/diagram`, `/transaksi`, `/budget`, `/aset`; periode di URL `?tahun=&bulan=` (periode default tidak ditulis). Path lain → `/`. Netlify SPA redirect sudah ada.
- **TanStack Query** (`src/lib/queries.ts`): satu query per tabel (budget per tahun), aktif hanya setelah login; mutasi memperbarui cache dari baris yang dikembalikan DB; cache dibersihkan saat terkunci.
- **Struktur**: `src/app/` (Auth/Privacy/Toast context, `useFinanceView`, ErrorBoundary), `src/pages/`, `src/components/layout/`, `src/components/ai-chat/` (hook + 5 bagian), `src/components/transactions/` (hook + 10 bagian), `src/lib/` (dataStore, budget, period, chatParser, transactionFilters, dates).
- **Uji kesetaraan**: rumus budget (20.000 kasus), parser AI Chat (2.671 kalimat, hash keluaran parser lama di `src/lib/__fixtures__/`), filter/sort (3.000 kombinasi vs salinan logika lama); tampilan 36/36 layar identik dengan kode sebelum refactor (`a8a994e`).
- **Perbaikan bug**: tanggal "hari ini" di Catat & AI Chat memakai UTC → transaksi pukul 00.00–06.59 WIB tercatat kemarin (`src/lib/dates.ts`). `window.alert` diganti toast.

## 7. Fase 3 — Redesign — selesai (1 Des 2026)

**Konsep B "Glass Gelap Halus"** dipilih pemilik (mockup A/B/C: `docs/design/fase3/`, hasil akhir 4 matriks: `docs/design/fase3/hasil/`). **Tema mengikuti perangkat** sampai pemilik memilih sendiri lewat tombol tema di header (Sistem → Terang → Gelap; `src/lib/theme.ts`, kunci `gf_theme_choice`, skrip pre-paint di `index.html`).

- **Fondasi:** token warna `src/styles/tokens.css` (terang/gelap; komponen dilarang menulis warna langsung), kit `src/styles/ui.css` (prefiks `gf-`) + `src/ui/` (Button, IconButton, Card/CardHead, Chip, Progress, Field — label/hint/error tertaut, Alert, Segmented, EmptyState, **Dialog**: portal, fokus terkunci & bertumpuk, Esc, fokus kembali, bottom sheet di HP). CSS lama (`index.css`, `App.css`) dan semua komponen lama dihapus.
- **Kerangka:** header (periode, privasi, tema, koneksi, kunci, AI Chat, Catat), tab pil desktop, navigasi bawah mengambang + tombol ＋ (Catat / AI Chat / status) di HP, tautan "Lewati ke konten", layar pemeriksaan sesi (tidak berkedip ke layar masuk saat reload).
- **Halaman** (`src/features/`): Ringkasan (net worth + target, 3 KPI, alokasi + Ubah income, tren 12 bulan — klik batang pindah bulan, transaksi per hari, kantong), Transaksi (cari, dialog filter, 10 preset urutan, chip filter aktif, total), Budget (alokasi, tabungan 35% + emas/saham, **tabel income 12 bulan dengan ubah per bulan** — baru), Aset (tahun berjalan, kantong likuid, non-likuid dengan dialog ubah saldo + keterangan), Diagram (4 stat, 2 grafik Recharts bertema, tabel 12 bulan).
- **Dialog:** Catat/Ubah (validasi, layar sukses + rekap hari), AI Chat (parser yang sama), Masuk, PIN, Lupa password/PIN (OTP 3 langkah), Koneksi, Hapus (konfirmasi menyebut transaksinya; sukses = toast).
- **Perubahan perilaku yang disengaja:** Diagram tidak lagi mengisi bulan tanpa transaksi dengan angka budget (dulu Jan–Jun) — kini "Tidak ada data". Hapus transaksi: modal sukses diganti toast. Multi-sort Shift+klik diganti 10 preset (mencakup kombinasi lama). Zoom tidak lagi dikunci (`user-scalable=no` dihapus). Favicon Vite diganti logo "G".
- **Aksesibilitas:** axe 56 pemeriksaan = 0 pelanggaran (kontras aksen terang & tombol bahaya diperbaiki). Saat terkunci hanya layar masuk yang dirender.
- **Ukuran:** bundle awal 1.030 kB → 636 kB (Diagram/Recharts 397 kB dimuat saat dibuka). Dependensi tak terpakai (date-fns, clsx, tailwind-merge) dihapus.

## 8. Fase 4 — Fitur baru — selesai (1 Des 2026)

Pemilik meminta semua usulan dikerjakan. Gambar 4 matriks: `docs/design/fase4/`.

1. **PWA**: `public/manifest.webmanifest`, ikon `public/icons/*` (dibuat `node scripts/make-icons.mjs`), `public/sw.js` (kerangka aplikasi saja; **request Supabase tidak pernah di-cache**; navigasi network-first + cadangan offline; ganti `VERSION` untuk membuang cache), tombol "Pasang aplikasi" (prompt Android/Chrome, petunjuk Safari di iOS). Header keamanan & cache di `netlify.toml`.
2. **Ekspor CSV / Excel** (`src/lib/xlsx.ts` — penulis .xlsx tanpa dependensi, `src/lib/exportData.ts`, dialog `features/system/ExportDialog.tsx`): dari halaman Transaksi (hasil filter/bulan/tahun/semua) dan Diagram (tahun + lembar Rekap). CSV ber-BOM dengan pencegahan formula injection. Divalidasi: ZIP + XML (xmllint) + render Quick Look.
3. **Pengeluaran berulang** (migrasi `20261201000000_recurring_transactions.sql`, sudah diterapkan di produksi 1 Des): tabel `recurring_transactions`, kolom `transactions.recurring_id/recurring_period` + indeks unik, fungsi `generate_recurring_transactions(p_today)` (SECURITY INVOKER, RLS pemilik) dipanggil sekali per buka aplikasi. Tanggal 31 → akhir bulan; transaksi yang dihapus tidak dibuat ulang (`last_generated_month`); jeda/berakhir dihormati. UI kartu di halaman Budget; ikon ↻ di daftar transaksi. Backup harian ikut mencadangkan tabel ini.
4. **Alokasi bisa diatur** (`src/lib/allocation.ts`, `settings.allocation_rules`, dialog "Atur alokasi" di Budget): 6 kantong + 4 limit belanja (total wajib 100%), porsi emas, ambang peringatan. Bulan tersimpan tidak berubah (budget = jumlah limit tersimpan); opsi hitung ulang bulan terpilih. Bawaan = 10/5/5/5/5/5 + 21/11/25/8.
5. **Peringatan budget** (`src/lib/alerts.ts`): banner di Ringkasan untuk kategori ≥ ambang (bawaan 85%) atau lewat budget; toast saat transaksi baru (Catat/AI Chat) membuat kategori melewati ambang/limit.

Lain-lain: toast dibersihkan saat aplikasi dikunci (bisa memuat nama transaksi). Baseline produksi 1 Des: budgeting 12, transactions 1416, assets 13, categories 10, settings 4, app_owners 1, recurring_transactions 0.

## 9. Fase 5 — Uji Master Checklist — selesai (1 Des 2026)

- Runner: `node e2e/checklist/run.mjs` (101 kasus, area A–L + cek produksi baca-saja P01–P08 + 6 kasus manual X01–X06), 4 matriks (Web 1366×900, HP 440×763 @3×), uji visual otomatis tiap kasus, memakai Supabase tiruan. Hasil: `hasil.json`/`hasil.csv` + screenshot kegagalan (folder keluaran di luar repo).
- Hasil siklus 3: semua kasus aplikasi PASS di 4 matriks, 0 masalah visual. P08 (Dependabot) sempat FAIL lalu lulus setelah pemilik mengizinkan (1 Des). Uji manual X01–X06 lulus (dikonfirmasi pemilik 1 Des). Data produksi tidak disentuh (jumlah baris sama sebelum/sesudah).
- Bug nyata yang ditemukan & diperbaiki: E07 "Hapus semua" di AI Chat tidak mengosongkan teks; G13 chip "Dijeda" tersembunyi di HP; D04 nominal terdorong keluar kotak di HP.
- Hasil di Google Sheet milik pemilik: "Master Test Checklist — Gahasa Finance" (tab Ringkasan berformula + Hasil Uji).
- Workflow backup diperbarui (cron 02:17 WIB, ikut jalan saat migrasi di-push, actions v6, permission minimal, keepalive jadwal).

## 10. Fase 6 — Rilis & audit (1 Des 2026)

- **CSP ketat** di `netlify.toml`: `script-src 'self'` (tanpa inline/eval), style dari situs + Google Fonts, `connect-src` hanya Supabase (https/wss) + Google Fonts (service worker mengambil font lewat fetch), `worker-src 'self' blob:` (canvas-confetti), `frame-ancestors`/`object-src 'none'`. Skrip tema pindah ke `public/theme-init.js`; service worker `gf-v2`. Bila domain Supabase berganti, ubah CSP juga.
- `vite preview` memakai header `netlify.toml` (vite.config.ts). `npm run test:csp` = seluruh uji alur pada build produksi + CSP asli (0 pelanggaran; uji negatif terbukti menangkap pelanggaran). `test:pwa` juga cek CSP; checklist P03 cek CSP produksi.
- **Netlify menyisipkan skrip lencana** (`/.netlify/scripts/hud?variant=public`, "Built with Netlify") yang menjalankan kode/style inline dan diblokir CSP. Dimatikan 1 Des lewat API (`built_with_badge_enabled: false`); produksi kini 0 pelanggaran CSP di 4 matriks.
- **Backup**: `npm run verify:backup` — unduh artifact terbaru, dekripsi di memori, bandingkan dengan produksi, pulihkan ke PGlite (skema + migrasi), checksum isi transaksi/budget/aset. Hasil 1 Des: semua tabel cocok, pemulihan utuh, isi identik. Skrip backup kini coba ulang otomatis saat API Supabase 5xx/429 (penyebab gagal 30 Nov).
- **Audit DB**: 7 tabel semua terpakai; storage tidak dipakai (0 bucket/0 objek); tanpa data yatim/anomali; RLS di semua tabel, anon tanpa grant; Performance Advisor 0. Audit kolom menyeluruh: 11 kolom tak terpakai dihapus atas persetujuan pemilik — `categories.percentage`, `assets.account_name` (migrasi `20261201020000`) serta `categories.color/icon`, `budgeting.month_name/total_income`, `transactions.is_completed/notes` (hanya teks otomatis), `recurring_transactions.notes` (migrasi `20261201030000`, fungsi transaksi berulang ikut diperbarui), `transactions.year/month` (kolom generated tak terbaca, migrasi `20261201040000`). Kolom `created_at`/`updated_at` dipertahankan sebagai jejak audit. Rincian awal: kolom warisan dengan persetujuan pemilik (migrasi `20261201020000_drop_legacy_columns.sql`, 1 Des, setelah backup terverifikasi; jumlah baris tidak berubah; backup lama tetap bisa dipulihkan). PostgREST max_rows 1000 < 1416 transaksi → aplikasi sudah mengambil per halaman.
- **Security Advisor**: `function_search_path_mutable` (update_updated_at_column) → migrasi `20261201010000_hardening_cleanup.sql` (juga hapus baris settings lama `auth_password_hash` & `recovery_email`), **diterapkan ke produksi 1 Des** setelah backup terverifikasi: settings 4→2, tabel lain tidak berubah, trigger updated_at teruji tetap berjalan, temuan Advisor hilang. `app_owners` tanpa policy = disengaja; `is_app_owner` executable oleh authenticated = wajib untuk policy (hanya boolean diri sendiri, signup tertutup); HIBP = paket Pro.
- **GitHub**: Dependabot alerts + security updates aktif (0 alert), secret scanning + push protection aktif, `main` dilindungi dari force-push & hapus (sama dengan Bapekkris), token Actions default read, tanpa webhook/deploy key, kolaborator hanya pemilik. Riwayat Git (17 commit) bersih: tidak ada token, passphrase, data keuangan, atau JWT selain anon key.
- **Netlify (dari luar)**: HTTPS paksa (301) + HSTS preload, header keamanan lengkap, source map tidak di-deploy, path sensitif (`.env`, `.git`, `backups/`, `src/`) hanya mengembalikan halaman aplikasi.
- Kode mati: `tsc --noUnusedLocals` 0; `testSupabaseConnection` dihapus, 13 export internal dicabut (tipe hasil generate Supabase & `cx` kit UI dipertahankan).
- LICENSE MIT, `package.json` v2.0.0 + metadata, README & `.env.example` ditulis ulang.
- Master Checklist siklus 4 (1 Des): 101 kasus × 4 matriks, 0 FAIL, 0 catatan visual (P03 CSP & P08 Dependabot lulus; X01–X06 lulus uji manual pemilik). Google Sheet diperbarui.

## 10b. Perapian tampilan iPhone (2 Des 2026)

Dari screenshot pemilik (iPhone, Safari):
- **Kartu & header menempel tepi layar di semua HP**: `main.gf-main { padding: … 0 … }` dan `.gf-header-row { padding: 12px 0 }` memakai bentuk singkat `padding` yang me-nol-kan padding samping `.gf-container`. Kini hanya padding atas/bawah yang ditulis; jarak tepi 16px kembali.
- **Kolom Tanggal/Jam keluar dari kartu & kolom jam menempel ke pilihan rekening** (AI Chat, Catat, filter Transaksi): `input[type=date|time]` di Safari iOS punya lebar minimum bawaan. `.gf-input[type=date|time]` kini `min-width: 0; display: block`, teks rata kiri, dan `appearance: none` khusus iOS (`@supports (-webkit-touch-callout: none)`). Jarak `.gf-ai-item` 10px.
- **Typo** "Pengeluaran hari itu" → `daySpendingTitle()` di `features/common.tsx`: "Pengeluaran hari ini" / "kemarin" / "Pengeluaran Senin, 30 Nov" (uji `common.test.ts`).
- Baris yang disorot di lembar "tersimpan" kini berjarak (`.gf-day-list`).
- Alat uji baru **`npm run look:ios <folder>`** (`e2e/look-ios.mjs`): mesin WebKit (Safari) ukuran iPhone 17 Pro Max, terang & gelap, 8 layar (5 halaman + AI Chat, lembar tersimpan, Catat); memeriksa geser horizontal, elemen keluar layar/kotak, kolom isian menempel, dan isi halaman yang menempel tepi layar. Pakai mock Supabase yang sama lewat adapter Puppeteer→Playwright. Sekali pasang: `npx playwright install webkit`. Catatan: WebKit desktop tidak meniru lebar minimum kolom tanggal iOS — kolom tanggal tetap perlu dicek di iPhone nyata.

## 10c. Uji Chrome + Safari (10 Des 2026)
Aturan pemilik (9 Des): **setiap perubahan wajib diuji** di Chrome dan Safari, web + ponsel, terang + gelap (Android/iOS/Windows/Mac lewat emulasi; jangan memasang Xcode/Android Studio).
- `e2e/browserLaunch.mjs` (dipindah dari cnt-it-apd-web): `BROWSER=chrome` (default, puppeteer seperti dulu) | `webkit` (Playwright WebKit = Safari; viewport < 768 px = iPhone) | `android` (Chromium mode Android). Dipakai `ui-smoke`, `router`, `flows`, `a11y`, `look`, `look-dialogs`, `checklist/run.mjs` (`pwa.mjs` tetap Chromium karena CDP service worker).
- `node e2e/safari.mjs` = **Safari asli** (safaridriver; sekali `sudo safaridriver --enable` + Develop → Allow Remote Automation). Hanya layar login produksi: Safari asli tidak bisa memakai Supabase tiruan.
- **Bug Safari yang diperbaiki** (`src/ui/Dialog.tsx`): (1) Safari macOS tidak memfokuskan tombol yang diklik mouse → fokus tidak kembali ke pembuka saat dialog ditutup → `src/ui/opener.ts` (`currentOpener()`); (2) Safari melewati tautan saat Tab, jadi fokus bisa keluar dari dialog tanpa terdeteksi → penjaga `focusin` mengembalikan fokus ke dialog teratas; dialog masuk tumpukan sebelum memfokuskan isinya (dialog bertumpuk aman).
- Uji D04 diperbarui (judul rekap kini "Pengeluaran hari ini/kemarin/<hari>", sejak `f56d686`); B08 di WebKit memakai Option+Tab (cara pengguna Safari mencapai tautan).
- Hasil 10 Des: Chrome/WebKit/Android masing-masing smoke 9, router 10, flows 34, a11y 68 pemeriksaan 0 pelanggaran, look & look-dialogs OK, checklist 0 FAIL (94–95 PASS/matriks, sisanya MANUAL/N/A); CSP flows; Safari asli 32/0; RLS 50/50; unit 38/38.

## 11. Terbuka / berikutnya

- Rilis GitHub **v2.0.0** dan **v2.0.1** (audit kolom) dibuat 1 Des 2026.
- Netlify dibereskan 1 Des: 68 deploy lama (Okt–27 Nov, masih memuat data seed) dihapus via API — permalink kini 404; 9 deploy bersih (sejak `a9d02d8`) disimpan untuk rollback; lencana dimatikan. Retensi deploy Netlify 90 hari.
- Permintaan penghapusan commit lama sudah diajukan pemilik ke GitHub Support (1 Des 2026); menunggu diproses. Cek: `gh api repos/gahasapurba/gahasa-financial-dashboard/commits/65e8f08` harus 404 bila sudah dihapus.
- **Netlify**: kuota akun sempat habis (28 Nov, semua situs 503) lalu pulih; build Fase 1 dideploy ulang lewat commit kosong `a9d02d8`. Hemat deploy: gabungkan perubahan dalam satu push, commit khusus dokumen pakai `[skip netlify]`, dan setelah push cek **hash bundle** (bukan hanya HTTP 200).
- Pemilik sudah login lewat OTP (28 Nov) dan memilih tetap memakai password & PIN lama — keputusan pemilik, jangan diangkat lagi.
- Riwayat Git sudah ditulis ulang (28 Nov, `git filter-repo`, force push): `seed_data.sql`/`seedData.json` dibuang dari semua commit; password, PIN, hash, email, dan angka tabungan disensor. Cadangan sebelum rewrite: `../_catatan-pribadi/gahasa-finance/repo-before-history-rewrite-2026-11-28.bundle`. **Commit lama masih bisa dibuka di GitHub lewat SHA** (mis. `65e8f08`) sampai GitHub Support menghapusnya: ajukan lewat https://support.github.com/request (kategori "Remove sensitive data", sebutkan repo & SHA `65e8f08b35b7d0d2b144c42f4de3f7c90d90d1d1`, `67059905`, `d8911dc8`, `47f7090d`, `7e30a8e`).
- `BACKUP_PASSPHRASE` ada di `.env`, secret GitHub, dan `../_catatan-pribadi/akun-dan-rahasia.md` (di luar Git) → pemilik sebaiknya juga menyimpannya di password manager.
- Baris `settings.auth_password_hash` & `recovery_email` sudah dihapus (migrasi `20261201010000`, 1 Des).
