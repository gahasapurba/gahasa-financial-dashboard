-- Hapus kolom warisan yang tidak dibaca/ditulis kode mana pun (audit Fase 6, 1 Des 2026;
-- disetujui pemilik). Nilai lamanya tersimpan di backup terenkripsi sebelum migrasi ini.
--   categories.percentage — persentase alokasi kini di settings.allocation_rules
--   assets.account_name   — tidak pernah ditampilkan/diubah aplikasi
-- Idempoten.
ALTER TABLE public.categories DROP COLUMN IF EXISTS percentage;
ALTER TABLE public.assets DROP COLUMN IF EXISTS account_name;
