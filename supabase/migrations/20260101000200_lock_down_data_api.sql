-- Supabase publishes every table of the public schema through its own data API, and its public (anon) key is meant to be
-- visible in the browser. This system never uses that API: all reads and writes go through the server, which checks
-- permissions itself. So the API gets no access at all: row level security is on for every table (with no policies, nothing
-- is visible), and the API roles lose every privilege, now and for tables created later.

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- new tables created later are protected automatically
CREATE OR REPLACE FUNCTION public.clinic_enable_rls() RETURNS event_trigger LANGUAGE plpgsql AS $$
DECLARE obj record;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE command_tag = 'CREATE TABLE' AND schema_name = 'public' LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', obj.object_identity);
  END LOOP;
END $$;

DO $$
BEGIN
  CREATE EVENT TRIGGER clinic_enable_rls_on_create ON ddl_command_end WHEN TAG IN ('CREATE TABLE') EXECUTE FUNCTION public.clinic_enable_rls();
EXCEPTION WHEN insufficient_privilege OR duplicate_object THEN
  RAISE NOTICE 'Event trigger not created; run the lockdown again after adding tables.';
END $$;
