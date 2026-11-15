-- ==============================================================================
-- Gahasa Purba Financial Management Database Schema
-- Supabase PostgreSQL Setup
-- Run this script in the Supabase SQL Editor:
-- https://supabase.com/dashboard/project/grxqecmplrbgjhhxzmaz/sql
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Drop existing tables if needed (Clean rebuild)
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.budgeting CASCADE;
DROP TABLE IF EXISTS public.assets CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.settings CASCADE;

-- 3. Categories Table
CREATE TABLE public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('Needs', 'Wants', 'Savings', 'Income')),
    percentage NUMERIC(5, 2) DEFAULT 0,
    color TEXT DEFAULT '#3b82f6',
    icon TEXT DEFAULT 'Receipt',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Transactions Table (Spending Tracker)
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
CREATE TABLE public.budgeting (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
CREATE TABLE public.assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category TEXT NOT NULL, -- 'Liquid', 'Non-Liquid', 'Savings Pockets'
    name TEXT NOT NULL UNIQUE,
    account_name TEXT,
    balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
    notes TEXT,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- 7. App Settings / Metadata Table
CREATE TABLE public.settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Disable RLS or Enable Public Access for Anon Key
-- This allows our client app with anon public key to read and insert/update
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgeting ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read-write for categories" ON public.categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for transactions" ON public.transactions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for budgeting" ON public.budgeting FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for assets" ON public.assets FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for settings" ON public.settings FOR ALL USING (true) WITH CHECK (true);

-- 9. Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_transactions_updated_at
BEFORE UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_budgeting_updated_at
BEFORE UPDATE ON public.budgeting
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
