-- PromptX AI — Update 8 Migration: Complete Subscriptions, Payments, Webhooks, Invoices & Atomic Quota

ALTER TABLE public.user_subscriptions
  ADD COLUMN IF NOT EXISTS billing_frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_frequency IN ('monthly', 'yearly')),
  ADD COLUMN IF NOT EXISTS pending_plan_id TEXT REFERENCES public.subscription_plans(id),
  ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS grant_type TEXT NOT NULL DEFAULT 'free_tier' CHECK (grant_type IN ('free_tier', 'provider_verified', 'admin_manual')),
  ADD COLUMN IF NOT EXISTS grant_reason TEXT;

CREATE TABLE IF NOT EXISTS public.subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.user_subscriptions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  from_plan TEXT,
  to_plan TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'stripe')),
  provider_customer_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider),
  UNIQUE (provider, provider_customer_id)
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'stripe')),
  provider_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'ignored', 'failed')),
  error_message TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES public.payment_transactions(id) ON DELETE SET NULL,
  plan_id TEXT NOT NULL REFERENCES public.subscription_plans(id),
  billing_period TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL,
  tax_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('issued', 'paid', 'void')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  provider_refund_id TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'canceled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Atomic quota consumption function to prevent race conditions
CREATE OR REPLACE FUNCTION public.consume_usage_quota(
  p_user_id UUID,
  p_category TEXT,
  p_billing_period TEXT,
  p_limit INTEGER,
  p_quantity INTEGER DEFAULT 1
)
RETURNS TABLE (allowed BOOLEAN, current_usage INTEGER, remaining INTEGER)
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_used INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id::TEXT || ':' || p_category || ':' || p_billing_period));

  SELECT COALESCE(SUM(quantity), 0)
  INTO v_used
  FROM public.usage_records
  WHERE user_id = p_user_id
    AND usage_category = p_category
    AND billing_period = p_billing_period;

  IF v_used + p_quantity > p_limit THEN
    RETURN QUERY SELECT false, v_used, GREATEST(0, p_limit - v_used);
    RETURN;
  END IF;

  INSERT INTO public.usage_records (user_id, usage_category, quantity, billing_period)
  VALUES (p_user_id, p_category, p_quantity, p_billing_period);

  RETURN QUERY SELECT true, v_used + p_quantity, GREATEST(0, p_limit - (v_used + p_quantity));
END;
$$;

ALTER TABLE public.subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own subscription events" ON public.subscription_events FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "Users read own invoices" ON public.invoices FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "Users manage own deletion requests" ON public.account_deletion_requests FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins manage webhook events" ON public.payment_webhook_events FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
