# Catatan Serah-Terima Pengembangan — Gahasa Financial Dashboard

Ringkasan status perombakan agar bisa dilanjutkan dari perangkat lain atau sesi AI baru. **Tidak berisi rahasia**: kredensial hanya ada di `.env` lokal (tidak ikut Git) dan secret GitHub.

Terakhir diperbarui: 28 November 2026 (Fase 0 & Fase 1 selesai).

---

## 1. Cara melanjutkan

1. `git pull origin main`.
2. `.env` di root repo (tidak ikut Git): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_MGMT_TOKEN`, `BACKUP_PASSPHRASE`.
3. `npm install`, `npm run build`.
4. Uji aturan akses database (lokal, PGlite, tidak menyentuh produksi): `npm run test:rls` (31 uji).
5. Uji UI tanpa login (hanya baca): `npm i --no-save puppeteer-core` lalu `npm run test:ui` (9 uji). Chrome: `CHROME_PATH` atau Chromium Playwright.

## 2. Tentang project

- Dasbor keuangan pribadi pemilik (single user). React 19 + Vite (JSX), Supabase, Netlify (auto-deploy dari `main`).
- Produksi: https://gahasa-financial-dashboard-app.netlify.app — Supabase `grxqecmplrbgjhhxzmaz` — repo **publik** `gahasapurba/gahasa-financial-dashboard` (keputusan pemilik).
- Siklus gajian: mulai tanggal 25, periode default otomatis pindah ke bulan berikutnya (`getDefaultFinancialPeriod` di `App.jsx`).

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

## 6. Terbuka / berikutnya

- **Netlify `usage_exceeded`** (28 Nov): semua situs di akun Netlify mati (503). Perlu dibereskan pemilik di dashboard Netlify. Setelah pulih, pastikan deploy terakhir adalah commit Fase 1 (`47f7090` atau lebih baru); jika masih build lama, jalankan "Trigger deploy". Build lama tidak berfungsi dengan RLS baru.
- Pemilik: login pertama lewat "Lupa password" (OTP), lalu ganti PIN lewat "Lupa PIN" (PIN lama pernah tertulis di repo).
- Riwayat Git sudah ditulis ulang (28 Nov, `git filter-repo`, force push): `seed_data.sql`/`seedData.json` dibuang dari semua commit; password, PIN, hash, email, dan angka tabungan disensor. Cadangan sebelum rewrite: `../_catatan-pribadi/gahasa-finance/repo-before-history-rewrite-2026-11-28.bundle`. **Commit lama masih bisa dibuka di GitHub lewat SHA** (mis. `65e8f08`) sampai GitHub Support menghapusnya: ajukan lewat https://support.github.com/request (kategori "Remove sensitive data", sebutkan repo & SHA `65e8f08b35b7d0d2b144c42f4de3f7c90d90d1d1`, `67059905`, `d8911dc8`, `47f7090d`, `7e30a8e`).
- Deploy lama di Netlify (permalink per deploy) masih memuat bundle dengan data seed → hapus riwayat deploy lama di Netlify setelah akun pulih.
- `BACKUP_PASSPHRASE` hanya ada di `.env` laptop ini & secret GitHub (tidak bisa dibaca ulang) → pemilik menyimpannya di password manager.
- Baris `settings.auth_password_hash` & `recovery_email` tidak dipakai lagi (dibiarkan; hanya terbaca pemilik).
- Fase 2: TypeScript, router, TanStack Query, pecah `App.jsx`/`TransactionsView.jsx`/`GeminiChatSyncModal.jsx`; ganti `window.alert` dengan toast.
