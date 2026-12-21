-- Polar webhook fix (additive, backward compatible).
-- Production's access_level enum was ('free', 'premium', 'lifetime'), while the
-- webhook and the extension use 'pro' and 'yearly'. Add the missing values;
-- 'premium' stays as a legacy value that the extension treats as 'pro'.
ALTER TYPE public.access_level ADD VALUE IF NOT EXISTS 'pro';
ALTER TYPE public.access_level ADD VALUE IF NOT EXISTS 'yearly';

-- Timestamp of the last Polar event applied, used to ignore out-of-order events.
ALTER TABLE public.user_access
  ADD COLUMN IF NOT EXISTS last_polar_event_at timestamptz;

-- Case-insensitive lookup of a user id by email, for the webhook only.
CREATE OR REPLACE FUNCTION public.find_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT id FROM auth.users
  WHERE lower(email) = lower(p_email)
  ORDER BY created_at
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.find_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_id_by_email(text) TO service_role;
