-- Customer-owned drafts and generated outputs. Application integration and
-- live RLS verification are required before this migration is deployed.
CREATE TABLE public.customer_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  profile jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(profile) = 'object'),
  idea jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(idea) = 'object'),
  outputs jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(outputs) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX customer_projects_owner_updated_idx ON public.customer_projects (owner_id, updated_at DESC);
ALTER TABLE public.customer_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_projects FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_projects TO authenticated;

CREATE POLICY "Customers read their own projects" ON public.customer_projects
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Customers create their own projects" ON public.customer_projects
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Customers update their own projects" ON public.customer_projects
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = owner_id)
  WITH CHECK ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Customers delete their own projects" ON public.customer_projects
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = owner_id);

CREATE FUNCTION public.touch_customer_project_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER customer_projects_touch_updated_at
  BEFORE UPDATE ON public.customer_projects FOR EACH ROW
  EXECUTE FUNCTION public.touch_customer_project_updated_at();
