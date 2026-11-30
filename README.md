# Gahasa Financial Dashboard

Sebuah sistem manajemen keuangan pribadi (*Personal Financial Management Dashboard*) modern yang responsif, terintegrasi langsung dengan database cloud Supabase, dan dilengkapi lapisan keamanan ganda (*Password Lock* & *Privacy PIN*).

Aplikasi ini dirancang untuk pemakaian jangka panjang dengan visualisasi alokasi *50/30/20 & Kaluna Financial Rules*, pelacakan pengeluaran harian/bulanan, sinkronisasi chat Gemini, serta ringkasan portofolio aset likuid & non-likuid.

🌐 **Live Demo / Production**: [https://gahasa-financial-dashboard-app.netlify.app](https://gahasa-financial-dashboard-app.netlify.app)

---

## ✨ Fitur Utama

### 1. 📊 Dashboard Ringkasan & KPI Keuangan
- **Kartu Ringkasan Realtime**: Menampilkan Total Income, Limit Budget (65%), Realisasi Belanja Aktual, Total Alokasi Tabungan/Investasi (35%), dan Total Net Worth.
- **Progress Target Net Worth**: Indikator capaian aset menuju target financial milestone.

### 2. 🎯 Budgeting & Alokasi Tabungan Dinamis
- **Perhitungan Alokasi Otomatis**:
  - **Tabungan & Investasi (35%)**: General Savings (10%), Marriage Savings (5%), Family Savings (5%), Social Savings (5%), Emergency Savings (5%), dan Investments (5%).
  - **Pengeluaran Terencana (65%)**: Housing / Cicilan (21%), Subscriptions / Langganan (11%), Daily Needs (25%), dan Shopping / Belanja (8%).
- **Form Ubah Gaji / Bonus**: Memungkinkan penyesuaian gaji pokok, bonus, uang lembur, THR, atau tunjangan per bulan dengan proteksi PIN keamanan.

### 3. 💸 Spending Tracker & Manajemen Transaksi
- **Pencatatan Cepat & Tanpa Hambatan**: Tambah pengeluaran baru (*Add Transaction*) dapat langsung diakses kapan saja.
- **Pencarian & Multi-Filter**: Filter berdasarkan rentang nominal, rentang tanggal kalender, kategori pengeluaran, akun bank (Bank Jago, Bank Mandiri, dll.), serta pengurutan multi-kolom (*multi-sorting*).
- **Floating Modals**: Modal konfirmasi hapus transaksi diposisikan menggunakan React Portal (`document.body`) agar selalu melayang di tengah layar tanpa perlu repot scroll.

### 4. 🤖 AI Gemini Chat Sync
- **Sinkronisasi Otomatis**: Integrasi impor dan parsing riwayat transaksi dari catatan chat atau ringkasan Gemini ke database secara batch.

### 5. 🏛️ Portofolio Aset & Pensiun
- **Aset Likuid (Bank Jago)**: Akumulasi dinamis dari tabungan bulanan.
- **Aset Non-Likuid (Manual / Editable)**: Saldo premi AXA Mandiri, BPJS Ketenagakerjaan (JHT & JP), Mandiri Healthcare (MHC), Mandiri Dana Pensiun, dan Mandiri MCO.
- **PIN Protected**: Pengeditan saldo aset non-likuid diproteksi oleh PIN privasi.

### 6. ⚙️ Fitur Fase 4
- **Pasang ke layar utama (PWA)**: terbuka seperti aplikasi, tetap terbuka saat sinyal buruk (data tidak disimpan di perangkat).
- **Ekspor Excel/CSV**: transaksi + rekap per bulan, langsung dari browser.
- **Pengeluaran berulang**: langganan/cicilan dicatat otomatis setiap bulan.
- **Alokasi bisa diatur**: persentase tabungan & limit belanja sesuai kebutuhan.
- **Peringatan budget**: banner & notifikasi saat kategori hampir/sudah lewat budget.

### 7. 🔒 Keamanan & Privasi
- **Login Supabase Auth**: data hanya bisa dibaca/ditulis oleh akun pemilik (Row Level Security di database, bukan sekadar kunci layar).
- **Privacy PIN (Hide / View Mode)**: menyembunyikan nominal di layar dan meminta PIN sebelum aksi sensitif (*Ubah Income*, *Edit Aset*, *Edit/Hapus Transaksi*).
- **Pemulihan lewat OTP email**: lupa password atau PIN → kode OTP ke email akun.
- **Backup harian terenkripsi** (GitHub Actions, AES-256).

---

## 🛠️ Tech Stack

- **Frontend**: [React 19](https://react.dev/), [Vite](https://vitejs.dev/), TypeScript, [React Router](https://reactrouter.com/), [TanStack Query](https://tanstack.com/query)
- **Icons & UI**: [Lucide React](https://lucide.dev/), Recharts, Canvas Confetti
- **Styling**: token CSS terang/gelap (ikut pengaturan perangkat, bisa diganti), kit UI `gf-*`, navigasi bawah mengambang di ponsel & tab pil di desktop
- **Database / Backend**: [Supabase](https://supabase.com/) (PostgreSQL + Auth + RLS)
- **Pengujian**: Vitest (logika), PGlite (aturan akses database), Puppeteer (alur & navigasi dengan Supabase tiruan), axe-core (aksesibilitas)
- **Deployment**: [Netlify](https://www.netlify.com/) (auto-deploy dari `main`)

---

## 🚀 Panduan Memulai (Local Development)

### 1. Clone Repository
```bash
git clone https://github.com/gahasapurba/gahasa-financial-dashboard.git
cd gahasa-financial-dashboard
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Konfigurasi Environment Variables
Salin file `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
Isi konfigurasi Supabase Anda pada file `.env`:
```env
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

### 4. Jalankan Server Development
```bash
npm run dev
```
Buka browser dan akses `http://localhost:5173`.

### 5. Build & Pengujian
```bash
npm run build         # tsc + vite build → dist/
npm test              # Vitest: rumus budget, periode, parser AI Chat, filter/sort, tanggal
npm run test:rls      # aturan akses database (Postgres WASM, tanpa menyentuh produksi)
npm run test:flows    # alur utama dengan Supabase tiruan (data sintetis)
npm run test:router   # navigasi & URL
npm run test:a11y     # aksesibilitas WCAG 2.1 AA (axe-core)
npm run test:ui       # layar masuk
npm run test:pwa      # PWA (setelah npm run build)
npm run look -- out/  # screenshot 4 matriks (web/HP × terang/gelap)
```

---

## 🗄️ Struktur Database (Supabase)

- `transactions` — catatan pengeluaran (tanggal, deskripsi, kategori, rekening, nominal).
- `budgeting` — income & alokasi per bulan (gaji, bonus, keterangan, tabungan, limit belanja).
- `assets` — aset likuid & non-likuid.
- `categories` — master kategori pengeluaran.
- `settings` — hash PIN privasi dan `finance_profile` (angka statis seperti saldo awal & target).
- `app_owners` — akun pemilik yang diizinkan RLS.

Setup baru: jalankan [`supabase_schema.sql`](supabase_schema.sql), lalu semua file di [`supabase/migrations/`](supabase/migrations) sesuai urutan nama. Repo ini publik, jadi **tidak ada data keuangan** di dalamnya.

---

## 📁 Struktur Direktori

```text
gahasa-finance/
├── .github/workflows/      # Backup harian terenkripsi
├── docs/                   # HANDOFF.md + desain Fase 3 (mockup & hasil 4 matriks)
├── e2e/                    # Uji alur/navigasi/aksesibilitas & screenshot (Supabase tiruan)
├── scripts/                # Backup database, uji layar masuk
├── supabase/               # Migrasi & uji RLS
└── src/
    ├── app/                # Context (Auth, Privacy, Theme, Toast), useFinanceView, ErrorBoundary
    ├── features/           # Halaman & dialog: dashboard, transactions, budget, assets, analytics, security, system
    ├── components/         # Layout (header, navigasi) & modal AI Chat
    ├── ui/                 # Kit komponen dasar (Button, Card, Dialog, Field, …)
    ├── styles/             # tokens.css (tema) & ui.css
    ├── lib/                # dataStore, queries, budget, period, chatParser, transactionFilters, dates, theme
    └── types/              # Tipe tabel Supabase & model
```

---

## 👤 Author

**Gahasa Timothius B.P. Purba**  
- Website: [https://gahasa-financial-dashboard-app.netlify.app](https://gahasa-financial-dashboard-app.netlify.app)
- GitHub: [@gahasapurba](https://github.com/gahasapurba)
