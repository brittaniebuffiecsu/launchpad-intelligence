\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, anon;
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
\ir ../supabase/migrations/20261204030000_customer_projects.sql
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
INSERT INTO public.customer_projects (id, title) VALUES ('10000000-0000-0000-0000-000000000001', 'A project');
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
INSERT INTO public.customer_projects (id, title) VALUES ('20000000-0000-0000-0000-000000000002', 'B project');
DO $$ BEGIN
  IF (SELECT count(*) FROM public.customer_projects) <> 1 OR EXISTS (SELECT 1 FROM public.customer_projects WHERE title = 'A project') THEN RAISE EXCEPTION 'cross-user read allowed'; END IF;
  UPDATE public.customer_projects SET title='stolen' WHERE id='10000000-0000-0000-0000-000000000001';
  IF FOUND THEN RAISE EXCEPTION 'cross-user update allowed'; END IF;
  DELETE FROM public.customer_projects WHERE id='10000000-0000-0000-0000-000000000001';
  IF FOUND THEN RAISE EXCEPTION 'cross-user delete allowed'; END IF;
  BEGIN
    INSERT INTO public.customer_projects (title,owner_id) VALUES ('forged', '00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'cross-user insert allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.customer_projects SET owner_id='00000000-0000-0000-0000-000000000001' WHERE title='B project';
    RAISE EXCEPTION 'ownership change allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN IF has_table_privilege('anon', 'public.customer_projects', 'SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'anonymous access granted'; END IF; END $$;
