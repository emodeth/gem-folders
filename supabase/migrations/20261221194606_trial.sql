-- 7-day free trial (additive).
ALTER TYPE public.access_level ADD VALUE IF NOT EXISTS 'trial';

ALTER TABLE public.user_access
  ADD COLUMN IF NOT EXISTS trial_used_at timestamptz;

-- Grants the trial once per user, atomically. Only the start-trial edge
-- function (service role) may call it.
CREATE OR REPLACE FUNCTION public.grant_trial(p_user_id uuid, p_days integer DEFAULT 7)
RETURNS TABLE (
  access_status public.access_level,
  current_period_end timestamptz,
  trial_used_at timestamptz,
  granted boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  r public.user_access%ROWTYPE;
  has_paid boolean;
BEGIN
  INSERT INTO public.user_access (user_id) VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO r FROM public.user_access ua WHERE ua.user_id = p_user_id FOR UPDATE;

  has_paid := r.access_status = 'lifetime'
    OR (r.access_status::text IN ('pro', 'yearly', 'premium') AND r.current_period_end > now());

  IF NOT has_paid AND r.trial_used_at IS NULL THEN
    UPDATE public.user_access ua
      SET access_status = 'trial',
          current_period_end = now() + make_interval(days => p_days),
          trial_used_at = now(),
          updated_at = now()
      WHERE ua.user_id = p_user_id
      RETURNING * INTO r;
    RETURN QUERY SELECT r.access_status, r.current_period_end, r.trial_used_at, true;
  ELSE
    RETURN QUERY SELECT r.access_status, r.current_period_end, r.trial_used_at, false;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.grant_trial(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_trial(uuid, integer) TO service_role;
