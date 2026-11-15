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

### 6. 🔒 Lapisan Keamanan Ganda (Security & Privacy)
- **Password Screen Lock**: Kunci layar masuk (*Session Lock*) untuk membatasi akses dasbor.
- **Privacy PIN (Hide / View Mode)**: Menyembunyikan nominal dan memproteksi semua aksi sensitif (*Ubah Income*, *Edit Aset*, *Edit Transaksi*, *Hapus Transaksi*).
- **Reset Keamanan Mandiri (2-Step OTP)**: Fitur reset Password dan PIN menggunakan kode OTP 8-digit yang dikirimkan langsung ke email recovery.

---

## 🛠️ Tech Stack

- **Frontend**: [React 19](https://react.dev/), [Vite](https://vitejs.dev/)
- **Icons & UI**: [Lucide React](https://lucide.dev/), Canvas Confetti
- **Styling**: Modern Glassmorphism CSS, Mobile-first responsive navigation bar (iOS-styled bottom bar & desktop tab navigation)
- **Database / Backend**: [Supabase](https://supabase.com/) (PostgreSQL, Supabase JS Client)
- **Deployment**: [Netlify](https://www.netlify.com/)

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

### 5. Build untuk Production
```bash
npm run build
```
Hasil build akan berada di direktori `dist/`.

---

## 🗄️ Struktur Database (Supabase)

Proyek ini menggunakan tabel-tabel utama berikut:
- `transactions`: Menyimpan riwayat catatan pengeluaran, akun bank, kategori, tanggal, dan nominal.
- `budgeting`: Menyimpan alokasi target per bulan, gaji pokok, bonus, dan alokasi tabungan.
- `assets`: Menyimpan daftar aset keuangan likuid dan non-likuid.
- `categories`: Master data kategori pengeluaran dan limit persentase.
- `settings`: Konfigurasi keamanan (`auth_password_hash`, `privacy_pin_hash`, `recovery_email`).

Skema DDL SQL lengkap tersedia pada file [`supabase_schema.sql`](supabase_schema.sql) dan seed data dasar di [`seed_data.sql`](seed_data.sql).

---

## 📁 Struktur Direktori

```text
gahasa-finance/
├── public/                 # Static assets & icons
├── src/
│   ├── assets/             # Brand logos & media
│   ├── components/         # Komponen UI utama
│   │   ├── AddTransactionModal.jsx
│   │   ├── AnalyticsRecapView.jsx
│   │   ├── AssetsView.jsx
│   │   ├── AuthLockModal.jsx
│   │   ├── BudgetView.jsx
│   │   ├── GeminiChatSyncModal.jsx
│   │   ├── PrivacyPinModal.jsx
│   │   ├── ResetSecurityModal.jsx
│   │   ├── SummaryCards.jsx
│   │   ├── SupabaseModal.jsx
│   │   └── TransactionsView.jsx
│   ├── lib/
│   │   ├── dataStore.js       # Logika perhitungan & data helper
│   │   ├── securityService.js # Enkripsi SHA-256, OTP, & verifikasi auth
│   │   └── supabaseClient.js  # Supabase client initializer
│   ├── App.jsx             # Root application & tab routing
│   ├── index.css           # Global theme & glassmorphism styling
│   └── main.jsx
├── netlify.toml            # Konfigurasi deployment Netlify
├── supabase_schema.sql     # Skema tabel database Supabase
├── seed_data.sql           # Data inisialisasi awal
└── README.md
```

---

## 👤 Author

**Gahasa Timothius B.P. Purba**  
- Website: [https://gahasa-financial-dashboard-app.netlify.app](https://gahasa-financial-dashboard-app.netlify.app)
- GitHub: [@gahasapurba](https://github.com/gahasapurba)
