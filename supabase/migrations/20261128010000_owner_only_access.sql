-- ==============================================================================
-- Fase 1 — Akses hanya untuk pemilik (Supabase Auth)
--
-- Sebelumnya semua tabel punya policy `FOR ALL USING (true)` untuk role public:
-- siapa pun yang memegang anon key (ada di repo & bundle publik) bisa membaca,
-- mengubah, dan menghapus seluruh data keuangan. Password/PIN aplikasi hanya
-- dicek di browser sehingga tidak melindungi data.
--
-- Setelah migrasi ini:
--   * anon        → tidak bisa membaca/menulis apa pun
--   * authenticated non-pemilik → tidak bisa membaca/menulis apa pun
--   * pemilik (user_id di public.app_owners) → akses penuh
--
-- Aditif terhadap data: tidak ada baris yang dihapus atau diubah.
-- ==============================================================================

BEGIN;

-- 1. Daftar pemilik aplikasi. Tidak ada policy → tidak terbaca lewat API;
--    hanya dibaca oleh fungsi SECURITY DEFINER di bawah.
CREATE TABLE IF NOT EXISTS public.app_owners (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.app_owners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_owners FROM anon, authenticated;

-- Pemilik saat ini = akun Auth dengan email pemulihan yang tersimpan di settings.
INSERT INTO public.app_owners (user_id)
SELECT u.id
FROM auth.users u
WHERE lower(u.email) = lower((SELECT value #>> '{}' FROM public.settings WHERE key = 'recovery_email'))
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.app_owners) THEN
    RAISE EXCEPTION 'Tidak ada akun pemilik yang cocok dengan recovery_email — migrasi dibatalkan agar aplikasi tidak terkunci total.';
  END IF;
END $$;

-- 2. Fungsi pengecek pemilik (STABLE, search_path dikunci).
CREATE OR REPLACE FUNCTION public.is_app_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.app_owners WHERE user_id = (SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.is_app_owner() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_app_owner() TO authenticated;

-- 3. Ganti policy terbuka dengan policy khusus pemilik.
DROP POLICY IF EXISTS "Allow public read-write for categories" ON public.categories;
DROP POLICY IF EXISTS "Allow public read-write for transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow public read-write for budgeting" ON public.budgeting;
DROP POLICY IF EXISTS "Allow public read-write for assets" ON public.assets;
DROP POLICY IF EXISTS "Allow public read-write for settings" ON public.settings;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories', 'transactions', 'budgeting', 'assets', 'settings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Owner full access" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "Owner full access" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.is_app_owner())) WITH CHECK ((SELECT public.is_app_owner()))', t);
    -- Lapisan kedua: anon tidak punya hak tabel sama sekali.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END $$;

-- Hash password lama tidak dipakai lagi (login pindah ke Supabase Auth).
-- Barisnya dibiarkan (aturan: tidak menghapus data) tetapi kini hanya terbaca pemilik.

COMMIT;
