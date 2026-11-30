-- Audit kolom menyeluruh (1 Des 2026, disetujui pemilik): hapus kolom yang tidak
-- dibaca aplikasi maupun database. Nilainya tersimpan di backup terenkripsi sebelum migrasi.
--   categories.color, categories.icon   — warna & ikon diambil dari peta di kode (categoryInfo)
--   budgeting.month_name                — hanya ditulis; nama bulan dihitung dari kolom month
--   budgeting.total_income              — kolom generated yang tidak pernah dibaca
--   transactions.is_completed           — selalu TRUE, tidak pernah dibaca
--   transactions.notes                  — hanya teks otomatis ("Imported from Gemini Chat",
--                                         "Berulang otomatis"); penanda berulang = recurring_id
--   recurring_transactions.notes        — tidak pernah diisi atau dibaca
-- Kolom created_at/updated_at sengaja dipertahankan (jejak audit otomatis).
-- Idempoten.

ALTER TABLE public.categories DROP COLUMN IF EXISTS color;
ALTER TABLE public.categories DROP COLUMN IF EXISTS icon;
ALTER TABLE public.budgeting DROP COLUMN IF EXISTS total_income;
ALTER TABLE public.budgeting DROP COLUMN IF EXISTS month_name;
ALTER TABLE public.transactions DROP COLUMN IF EXISTS is_completed;
ALTER TABLE public.transactions DROP COLUMN IF EXISTS notes;
ALTER TABLE public.recurring_transactions DROP COLUMN IF EXISTS notes;

-- Fungsi transaksi berulang tanpa kolom yang dihapus (hak akses tetap: CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION public.generate_recurring_transactions(p_today DATE)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  r public.recurring_transactions%ROWTYPE;
  m DATE;
  last_m DATE;
  due DATE;
  dim INT;
  inserted INT := 0;
  n INT;
BEGIN
  IF p_today IS NULL OR p_today > CURRENT_DATE + 2 THEN
    RAISE EXCEPTION 'Tanggal tidak valid';
  END IF;

  FOR r IN
    SELECT * FROM public.recurring_transactions
    WHERE is_active AND start_month <= p_today
    ORDER BY created_at
    FOR UPDATE
  LOOP
    m := CASE WHEN r.last_generated_month IS NULL THEN r.start_month
              ELSE (r.last_generated_month + INTERVAL '1 month')::date END;
    last_m := NULL;
    WHILE m <= date_trunc('month', p_today)::date AND (r.end_month IS NULL OR m <= r.end_month) LOOP
      dim := extract(day FROM (m + INTERVAL '1 month - 1 day'))::int;
      due := m + (LEAST(r.day_of_month, dim) - 1);
      EXIT WHEN due > p_today;
      INSERT INTO public.transactions (date, description, category, amount, account, recurring_id, recurring_period, created_at)
      VALUES (due, r.description, r.category, r.amount, r.account, r.id, to_char(m, 'YYYY-MM'),
              (due + TIME '12:00') AT TIME ZONE 'Asia/Jakarta')
      ON CONFLICT DO NOTHING;
      GET DIAGNOSTICS n = ROW_COUNT;
      inserted := inserted + n;
      last_m := m;
      m := (m + INTERVAL '1 month')::date;
    END LOOP;
    IF last_m IS NOT NULL THEN
      UPDATE public.recurring_transactions SET last_generated_month = last_m WHERE id = r.id;
    END IF;
  END LOOP;
  RETURN inserted;
END;
$$;
