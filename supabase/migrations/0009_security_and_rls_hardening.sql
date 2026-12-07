-- PromptX AI — Migration 0009: Security & RLS Hardening
-- 1. Pin search_path on SECURITY DEFINER functions to prevent search_path hijacking.
-- 2. Restrict consume_usage_quota execution to service_role only.
-- 3. Prevent non-admin users from self-modifying profiles.account_status.

CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = check_user_id AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.consume_usage_quota(
  p_user_id UUID,
  p_category TEXT,
  p_billing_period TEXT,
  p_limit INTEGER,
  p_quantity INTEGER DEFAULT 1
)
RETURNS TABLE (allowed BOOLEAN, current_usage INTEGER, remaining INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_used INTEGER;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'p_quantity must be positive';
  END IF;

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

REVOKE ALL ON FUNCTION public.consume_usage_quota(UUID, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_usage_quota(UUID, TEXT, TEXT, INTEGER, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.protect_profile_account_status()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
    IF current_user NOT IN ('postgres', 'service_role') AND NOT public.is_admin(auth.uid()) THEN
      RAISE EXCEPTION 'Only administrators may change account_status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_account_status ON public.profiles;
CREATE TRIGGER trg_protect_profile_account_status
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_account_status();
