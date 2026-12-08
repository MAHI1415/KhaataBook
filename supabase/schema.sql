-- =============================================================================
-- KhaataBook / Hisab-Kitab — Supabase PostgreSQL Schema (Clean Zero-Data Start)
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Borrowers Table
CREATE TABLE IF NOT EXISTS public.borrowers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  principal_amount NUMERIC(14, 2) NOT NULL CHECK (principal_amount >= 0),
  remaining_principal NUMERIC(14, 2) NOT NULL CHECK (remaining_principal >= 0),
  interest_type TEXT NOT NULL CHECK (interest_type IN ('rate', 'fixed')),
  interest_rate NUMERIC(8, 3) NOT NULL DEFAULT 0 CHECK (interest_rate >= 0),
  fixed_interest_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (fixed_interest_amount >= 0),
  daily_penalty_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (daily_penalty_amount >= 0),
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  start_date DATE NOT NULL,
  next_due_date DATE NOT NULL,
  last_payment_date DATE NULL,
  total_interest_collected NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_interest_collected >= 0),
  total_principal_collected NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_principal_collected >= 0),
  total_penalty_collected NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_penalty_collected >= 0),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- If upgrading an existing table, ensure new penalty columns exist:
ALTER TABLE public.borrowers
  ADD COLUMN IF NOT EXISTS daily_penalty_amount NUMERIC(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.borrowers
  ADD COLUMN IF NOT EXISTS total_penalty_collected NUMERIC(14, 2) NOT NULL DEFAULT 0;

-- 2. Transactions / Payment History Table
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  borrower_id UUID NOT NULL REFERENCES public.borrowers(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('interest', 'principal', 'both', 'disbursement', 'penalty')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  interest_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (interest_amount >= 0),
  principal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (principal_amount >= 0),
  penalty_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (penalty_amount >= 0),
  payment_date DATE NOT NULL,
  advance_due_date BOOLEAN NOT NULL DEFAULT TRUE,
  previous_due_date DATE NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS penalty_amount NUMERIC(14, 2) NOT NULL DEFAULT 0;

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_borrowers_next_due_date ON public.borrowers(next_due_date);
CREATE INDEX IF NOT EXISTS idx_transactions_borrower_date ON public.transactions(borrower_id, payment_date DESC, created_at DESC);

-- 4. Automatic updated_at trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_borrowers_updated_at ON public.borrowers;
CREATE TRIGGER set_borrowers_updated_at
  BEFORE UPDATE ON public.borrowers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 5. Row Level Security (Personal Khaata Access)
ALTER TABLE public.borrowers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow personal khaata access on borrowers" ON public.borrowers;
CREATE POLICY "Allow personal khaata access on borrowers"
  ON public.borrowers
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow personal khaata access on transactions" ON public.transactions;
CREATE POLICY "Allow personal khaata access on transactions"
  ON public.transactions
  FOR ALL
  USING (true)
  WITH CHECK (true);
