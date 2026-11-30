-- ==============================================================================
-- Fase 4 — Pengeluaran berulang (langganan, cicilan, iuran bulanan).
--
-- * recurring_transactions: aturan (nominal, kategori, rekening, tanggal tiap bulan,
--   bulan mulai/berakhir, aktif).
-- * transactions.recurring_id + recurring_period ('YYYY-MM') + indeks unik:
--   satu aturan tidak pernah membuat dua transaksi untuk bulan yang sama, walau
--   aplikasi dibuka bersamaan di dua perangkat.
-- * generate_recurring_transactions(p_today): mencatat transaksi yang sudah jatuh
--   tempo sampai p_today. last_generated_month mencegah transaksi yang sengaja
--   dihapus pemilik dibuat ulang.
--
-- Aditif: tidak ada data lama yang diubah/dihapus. Akses khusus pemilik (RLS).
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.recurring_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 200),
  category TEXT NOT NULL,
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  account TEXT NOT NULL DEFAULT 'Bank Mandiri',
  day_of_month INT NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  start_month DATE NOT NULL CHECK (extract(day FROM start_month) = 1),
  end_month DATE CHECK (end_month IS NULL OR extract(day FROM end_month) = 1),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_generated_month DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_month IS NULL OR end_month >= start_month)
);

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS recurring_id UUID REFERENCES public.recurring_transactions(id) ON DELETE SET NULL;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS recurring_period TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS transactions_recurring_once
  ON public.transactions (recurring_id, recurring_period) WHERE recurring_id IS NOT NULL;

DROP TRIGGER IF EXISTS update_recurring_updated_at ON public.recurring_transactions;
CREATE TRIGGER update_recurring_updated_at
BEFORE UPDATE ON public.recurring_transactions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS: hanya pemilik (sama dengan tabel lain).
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owner full access" ON public.recurring_transactions;
CREATE POLICY "Owner full access" ON public.recurring_transactions FOR ALL TO authenticated
  USING ((SELECT public.is_app_owner())) WITH CHECK ((SELECT public.is_app_owner()));
REVOKE ALL ON public.recurring_transactions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_transactions TO authenticated;

-- Pembuat transaksi jatuh tempo. SECURITY INVOKER → RLS pemilik tetap berlaku.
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
      INSERT INTO public.transactions (date, description, category, amount, account, is_completed, notes, recurring_id, recurring_period, created_at)
      VALUES (due, r.description, r.category, r.amount, r.account, TRUE, 'Berulang otomatis', r.id, to_char(m, 'YYYY-MM'),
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
REVOKE ALL ON FUNCTION public.generate_recurring_transactions(DATE) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.generate_recurring_transactions(DATE) TO authenticated;

COMMIT;
