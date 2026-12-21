-- Prompt library cloud sync (additive).
-- One row per user holding their saved prompts as JSONB, same shape as
-- user_folders / user_bookmarks. Owner-only access via RLS.

CREATE TABLE IF NOT EXISTS public.user_prompts (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  prompts_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_prompts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own prompts" ON public.user_prompts;
CREATE POLICY "Users manage own prompts" ON public.user_prompts
  FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- Reuses the trigger function created in 001_user_data_tables.sql.
DROP TRIGGER IF EXISTS update_user_prompts_updated_at ON public.user_prompts;
CREATE TRIGGER update_user_prompts_updated_at
  BEFORE UPDATE ON public.user_prompts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
