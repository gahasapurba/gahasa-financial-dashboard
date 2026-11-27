-- Fase 0: BudgetView mengirim kolom `notes` (keterangan bonus/lembur/THR) yang
-- tidak pernah ada di tabel budgeting. Upsert gagal (PGRST204) tetapi error
-- diabaikan, sehingga income hanya tersimpan di localStorage lalu "hilang".
-- Aditif, tidak menghapus data.
ALTER TABLE public.budgeting ADD COLUMN IF NOT EXISTS notes TEXT;
