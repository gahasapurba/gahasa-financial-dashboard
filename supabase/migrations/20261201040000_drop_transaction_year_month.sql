-- Audit kolom lanjutan (1 Des 2026, disetujui pemilik): transactions.year & .month
-- adalah kolom generated dari `date` yang tidak dibaca aplikasi (periode dihitung
-- dari `date` di klien) dan tidak dipakai indeks/fungsi mana pun. Idempoten.
ALTER TABLE public.transactions DROP COLUMN IF EXISTS year;
ALTER TABLE public.transactions DROP COLUMN IF EXISTS month;
