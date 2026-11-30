# 💰 Gahasa Finance — Dasbor Keuangan Pribadi

Aplikasi web pribadi untuk mencatat pengeluaran harian, mengatur budget bulanan dengan alokasi tabungan otomatis, dan memantau aset. Nyaman dipakai di HP maupun laptop, bisa dipasang ke layar utama seperti aplikasi.

🌐 **Produksi:** [gahasa-financial-dashboard-app.netlify.app](https://gahasa-financial-dashboard-app.netlify.app) (khusus pemilik akun)

Repo ini publik, tetapi **tidak berisi data keuangan apa pun**. Semua data ada di database Supabase dan hanya bisa dibuka akun pemilik.

---

## ✨ Fitur

- **Ringkasan bulanan:** income, limit belanja, realisasi, tabungan, dan total aset bersih; pilih bulan & tahun lewat URL (`?tahun=&bulan=`).
- **Catat cepat:** tambah pengeluaran dari tombol di header (laptop) atau tombol mengambang (HP); ubah & hapus dengan konfirmasi.
- **AI Chat:** tempel catatan bebas ("kopi 28rb jago jam 09:15") → dibaca jadi banyak transaksi sekaligus, cek dulu sebelum disimpan.
- **Transaksi:** cari, filter (kategori, rekening, nominal, tanggal), urutkan.
- **Budget & alokasi:** persentase tabungan dan limit belanja per kategori bisa diatur sendiri (total wajib 100%); income per bulan dengan keterangan.
- **Peringatan budget:** banner dan notifikasi saat kategori mendekati atau melewati batas.
- **Pengeluaran berulang:** langganan, cicilan, dan iuran dicatat otomatis pada tanggalnya; transaksi yang dihapus tidak dibuat ulang.
- **Aset:** aset likuid (dihitung dari tabungan bulanan) dan non-likuid (diisi manual).
- **Diagram:** tren dan komposisi pengeluaran.
- **Ekspor:** Excel (.xlsx) atau CSV untuk hasil filter, satu bulan, satu tahun, atau semua data, langsung dari browser.
- **PWA:** pasang ke layar utama; kerangka aplikasi tetap terbuka saat sinyal buruk (data keuangan tidak pernah disimpan di cache).
- **Tampilan:** tema terang/gelap mengikuti perangkat (bisa diganti), memenuhi WCAG 2.1 AA.

## 🔐 Keamanan

- Login **Supabase Auth**; pendaftaran akun publik ditutup.
- **Row Level Security** di setiap tabel: hanya akun yang terdaftar di `app_owners` yang bisa membaca atau menulis. Pengunjung tanpa login ditolak di database, bukan hanya di layar.
- **PIN privasi:** nominal disembunyikan sampai PIN dimasukkan; aksi sensitif (ubah income, aset, transaksi) meminta PIN. Lupa password/PIN → kode OTP ke email akun.
- **Content-Security-Policy** ketat (`script-src 'self'` tanpa `unsafe-inline`/`unsafe-eval`, koneksi hanya ke Supabase), `X-Frame-Options: DENY`, `nosniff`, halaman `noindex`.
- **Backup harian terenkripsi** (AES-256 + PBKDF2) lewat GitHub Actions sekitar 02.17 WIB, juga setiap kali migrasi database di-push. Karena repo publik, hanya berkas terenkripsi yang diunggah.
- Ekspor CSV dilindungi dari *formula injection*.
- Anon key di kode memang publik oleh desain Supabase; keamanan data dijaga RLS.

## 🛠️ Teknologi

- **Frontend:** React 19, TypeScript, Vite, React Router, TanStack Query, Recharts, Lucide.
- **Backend:** Supabase (PostgreSQL, Auth, RLS, satu fungsi RPC untuk transaksi berulang).
- **Hosting:** Netlify (auto-deploy dari `main`).
- **Pengujian:** Vitest, PGlite (Postgres WASM untuk uji RLS), Puppeteer dengan Supabase tiruan, axe-core.

```text
src/
├── app/          # Context (Auth, Privacy, Theme, Toast), ErrorBoundary
├── features/     # Halaman & dialog: dashboard, transactions, budget, recurring, assets, analytics, security, system
├── components/   # Layout (header, navigasi) & AI Chat
├── ui/           # Kit komponen dasar (Button, Card, Dialog, Field, …)
├── styles/       # tokens.css (warna tema) & ui.css
├── lib/          # Akses data, query, rumus budget & alokasi, parser chat, ekspor xlsx/csv, PWA
└── types/        # Tipe tabel Supabase & model
supabase/         # Migrasi & uji RLS
e2e/              # Uji alur, navigasi, aksesibilitas, CSP, PWA, Master Checklist
scripts/          # Backup database, ikon PWA
docs/             # HANDOFF (status & keputusan) dan desain
```

## 🚀 Menjalankan Sendiri

### 1. Supabase
Buat project, jalankan [`supabase_schema.sql`](supabase_schema.sql) lalu semua file di [`supabase/migrations/`](supabase/migrations) sesuai urutan nama. Buat akun di Auth, tambahkan `user_id`-nya ke tabel `app_owners`, lalu tutup pendaftaran publik.

### 2. Konfigurasi
```bash
cp .env.example .env   # isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
npm install
```
Bila domain Supabase berbeda, ubah juga `connect-src` di Content-Security-Policy pada [`netlify.toml`](netlify.toml).

### 3. Jalankan & deploy
```bash
npm run dev      # http://localhost:5173
npm run build    # → dist/ (Netlify memakai perintah ini)
```
Backup terenkripsi butuh secret GitHub `SUPABASE_MGMT_TOKEN` dan `BACKUP_PASSPHRASE`.

## 🧪 Pengujian

Semua uji UI memakai Supabase tiruan dengan data sintetis, jadi tidak menyentuh produksi.

```bash
npm test              # Vitest: rumus budget & alokasi, periode, parser AI Chat, filter, ekspor
npm run test:rls      # aturan akses database (Postgres WASM)
npm run test:flows    # alur utama: masuk, PIN, catat, AI Chat, budget, berulang, ekspor, kunci
npm run test:csp      # alur yang sama pada build produksi + header CSP asli; 0 pelanggaran
npm run test:router   # navigasi & URL
npm run test:a11y     # aksesibilitas WCAG 2.1 AA (axe-core), terang & gelap
npm run test:pwa      # PWA, offline & CSP (setelah npm run build)
npm run look -- out/  # screenshot 4 matriks (web/HP × terang/gelap)
node e2e/checklist/run.mjs out/   # Master Test Checklist: 100+ kasus × 4 matriks + audit visual
```

## 📱 Cara Pakai

- **Pasang di iPhone:** buka di Safari → Bagikan → *Tambahkan ke Layar Utama*. Android/desktop: tombol *Pasang aplikasi* di header atau menu.
- **Lihat nominal:** tekan ikon mata di header lalu masukkan PIN. Tombol gembok mengunci aplikasi kembali.
- **Catat banyak sekaligus:** buka AI Chat, tempel catatan (satu transaksi per baris), periksa, lalu simpan.
- **Atur budget:** halaman Budget → *Atur alokasi* untuk persentase, *Ubah income* untuk gaji & bonus bulan itu.

## 📄 Lisensi

[MIT](LICENSE) © 2026 Gahasa Purba
