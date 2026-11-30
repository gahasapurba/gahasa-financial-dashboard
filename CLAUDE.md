# CLAUDE.md — Gahasa Financial Dashboard

Dasbor keuangan pribadi pemilik. Repo **publik**; produksi auto-deploy dari `main` ke Netlify.
Status & keputusan lengkap: `docs/HANDOFF.md` (baca dulu).

## Aturan kerja
- Balas pemilik dalam Bahasa Indonesia.
- `git pull` dulu. Sebelum push: `npm run build`, `npm test`, `npm run test:rls`; untuk perubahan UI juga `npm run test:flows`, `npm run test:router`, `npm run test:a11y` (0 pelanggaran), lalu tunjukkan hasil dalam **4 matriks** (`npm run look`).
- Desain: konsep B (`docs/design/fase3/`). Warna hanya lewat token `src/styles/tokens.css`; komponen dari `src/ui/`; tema terang & gelap wajib sama baiknya.
- **Hemat deploy Netlify**: gabungkan perubahan dalam satu push; commit khusus dokumen pakai `[skip netlify]`; setelah push pastikan hash bundle produksi berubah.
- **Jangan pernah** menaruh data keuangan, hash, password, PIN, email, token, atau isi backup di repo, log, atau screenshot. Data uji hanya sintetis (`e2e/fixtures.mjs`).
- Data produksi tidak boleh dihapus; migrasi aditif; bandingkan jumlah baris sebelum/sesudah. Uji yang menulis ke produksi: backup dulu, hanya baris bertanda `UJI OTOMATIS`.
- Perubahan RLS/skema produksi: tulis migrasi di `supabase/migrations/`, uji di `supabase/tests/rls.test.mjs`, minta OK pemilik, regenerate `src/types/database.ts`.
- Rahasia hanya di `.env` (tidak ikut Git) dan secret GitHub.
