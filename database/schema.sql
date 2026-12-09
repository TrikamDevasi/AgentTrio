-- Agent Trio — Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor before enabling authentication & persistence.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User-owned generated event plans (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.event_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_date DATE NOT NULL,
  budget NUMERIC(12, 2) NOT NULL CHECK (budget >= 50),
  currency TEXT NOT NULL DEFAULT 'USD',
  guests INTEGER NOT NULL CHECK (guests >= 2),
  plan_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_plans_user_id ON public.event_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_event_plans_created_at ON public.event_plans(created_at DESC);

-- Automatically maintain updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_event_plans_updated_at ON public.event_plans;
CREATE TRIGGER trg_event_plans_updated_at
  BEFORE UPDATE ON public.event_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security: users can only access and mutate their own plans
ALTER TABLE public.event_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own plans" ON public.event_plans;
CREATE POLICY "Users can view own plans"
  ON public.event_plans
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own plans" ON public.event_plans;
CREATE POLICY "Users can insert own plans"
  ON public.event_plans
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own plans" ON public.event_plans;
CREATE POLICY "Users can update own plans"
  ON public.event_plans
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own plans" ON public.event_plans;
CREATE POLICY "Users can delete own plans"
  ON public.event_plans
  FOR DELETE
  USING (auth.uid() = user_id);
