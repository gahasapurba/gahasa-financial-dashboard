-- ==============================================================================
-- Gahasa Purba Financial Management Database Schema
-- Supabase PostgreSQL Setup
-- Struktur dasar tabel (idempoten, TIDAK menghapus data). Urutan setup baru:
--   1. file ini   2. semua file di supabase/migrations/ sesuai urutan nama
-- Run this script in the Supabase SQL Editor:
-- https://supabase.com/dashboard/project/grxqecmplrbgjhhxzmaz/sql
-- ==============================================================================

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('Needs', 'Wants', 'Savings', 'Income')),
    percentage NUMERIC(5, 2) DEFAULT 0,
    color TEXT DEFAULT '#3b82f6',
    icon TEXT DEFAULT 'Receipt',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Transactions Table (Spending Tracker)
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    account TEXT DEFAULT 'Bank Jago',
    is_completed BOOLEAN DEFAULT TRUE,
    notes TEXT,
    year INT GENERATED ALWAYS AS (EXTRACT(YEAR FROM date)::INT) STORED,
    month INT GENERATED ALWAYS AS (EXTRACT(MONTH FROM date)::INT) STORED,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Monthly Budgeting Table
CREATE TABLE IF NOT EXISTS public.budgeting (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    year INT NOT NULL,
    month INT NOT NULL, -- 1 to 12
    month_name TEXT NOT NULL, -- 'January', 'February', etc.
    monthly_salary NUMERIC(15, 2) DEFAULT 0,
    bonus_allowance NUMERIC(15, 2) DEFAULT 0,
    total_income NUMERIC(15, 2) GENERATED ALWAYS AS (monthly_salary + bonus_allowance) STORED,
    -- Savings allocations (nominal)
    general_savings NUMERIC(15, 2) DEFAULT 0,
    marriage_savings NUMERIC(15, 2) DEFAULT 0,
    family_savings NUMERIC(15, 2) DEFAULT 0,
    social_savings NUMERIC(15, 2) DEFAULT 0,
    emergency_savings NUMERIC(15, 2) DEFAULT 0,
    investments NUMERIC(15, 2) DEFAULT 0,
    -- Expenses allocations (budget limit)
    housing_budget NUMERIC(15, 2) DEFAULT 0,
    subscriptions_budget NUMERIC(15, 2) DEFAULT 0,
    daily_needs_budget NUMERIC(15, 2) DEFAULT 0,
    shopping_budget NUMERIC(15, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(year, month)
);

-- 6. Assets & Net Worth Table
CREATE TABLE IF NOT EXISTS public.assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL, -- 'Liquid', 'Non-Liquid', 'Savings Pockets'
    name TEXT NOT NULL UNIQUE,
    account_name TEXT,
    balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
    notes TEXT,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- 7. App Settings / Metadata Table
CREATE TABLE IF NOT EXISTS public.settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Row Level Security
-- RLS wajib aktif. Policy (akses khusus pemilik) ada di
-- supabase/migrations/20261128010000_owner_only_access.sql — jalankan semua
-- migrasi di folder itu setelah file ini.
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgeting ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- 9. Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_transactions_updated_at ON public.transactions;
CREATE TRIGGER update_transactions_updated_at
BEFORE UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_budgeting_updated_at ON public.budgeting;
CREATE TRIGGER update_budgeting_updated_at
BEFORE UPDATE ON public.budgeting
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
