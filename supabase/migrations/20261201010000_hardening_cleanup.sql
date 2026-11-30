-- Fase 6 — pengerasan & pembersihan (hasil audit Security Advisor, 1 Des 2026).
-- Idempoten; aman dijalankan ulang.

-- 1. Fungsi trigger updated_at: kunci search_path (Advisor: function_search_path_mutable)
--    dan cabut EXECUTE dari klien. Trigger tetap berjalan: hak EXECUTE hanya diperiksa
--    saat CREATE TRIGGER, bukan saat trigger dipicu.
ALTER FUNCTION public.update_updated_at_column() SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- 2. Baris settings peninggalan versi lama (sebelum Supabase Auth, Fase 1): hash password
--    lama & email pemulihan tidak dipakai kode lagi. Pemilik sudah tercatat di app_owners,
--    jadi pengaman migrasi 20261128010000 tidak terpengaruh.
DELETE FROM public.settings WHERE key IN ('auth_password_hash', 'recovery_email')
  AND EXISTS (SELECT 1 FROM public.app_owners);
