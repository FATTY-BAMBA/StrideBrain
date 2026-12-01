-- Group roles only. Environment logins are created separately by the operator.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='stridebrain_app') THEN
    CREATE ROLE stridebrain_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='stridebrain_identity') THEN
    CREATE ROLE stridebrain_identity NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO stridebrain_app, stridebrain_identity;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM stridebrain_app, stridebrain_identity;
DO $$ DECLARE t record; r text; f record; BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t.relname);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t.relname);
  END LOOP;
  FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables meta ON meta.table_schema=c.table_schema AND meta.table_name=c.table_name WHERE c.table_schema='public' AND c.column_name='organizationId' AND meta.table_type='BASE TABLE'
  LOOP
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO stridebrain_app',t.table_name);
    EXECUTE format('CREATE POLICY firm_scope ON public.%I TO stridebrain_app USING ("organizationId" = NULLIF(current_setting(''stridebrain.organization_id'',true),'''')) WITH CHECK ("organizationId" = NULLIF(current_setting(''stridebrain.organization_id'',true),''''))',t.table_name);
  END LOOP;
  GRANT SELECT ON public."IssuedQuotePrice" TO stridebrain_app;
  GRANT SELECT,INSERT,UPDATE,DELETE ON public."Organization" TO stridebrain_app;
  CREATE POLICY firm_scope ON public."Organization" TO stridebrain_app
    USING (id=NULLIF(current_setting('stridebrain.organization_id',true),''))
    WITH CHECK (id=NULLIF(current_setting('stridebrain.organization_id',true),''));
  FOREACH r IN ARRAY ARRAY['AuthUser','AuthSession','AuthAccount','AuthVerification','AuthRateLimit','SignInCounter','Organization','Person','Membership','MembershipCapabilityGrant','ProjectAssignment','IdentityLink','DemoSession']
  LOOP
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO stridebrain_identity',r);
    EXECUTE format('CREATE POLICY identity_scope ON public.%I TO stridebrain_identity USING (true) WITH CHECK (true)',r);
  END LOOP;
  GRANT INSERT ON public."AuditEvent" TO stridebrain_identity;
  CREATE POLICY identity_audit_insert ON public."AuditEvent" FOR INSERT TO stridebrain_identity WITH CHECK (true);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON SCHEMA public FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I',r);
    END IF;
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path TO pg_catalog, public',f.signature);
  END LOOP;
END $$;

-- Owned by the migration principal, never by either runtime role. Under FORCE RLS
-- a migration owner without suitable policy/BYPASSRLS returns false (fails closed).
CREATE FUNCTION public.stridebrain_session_is_live(session_id text, person_id text, membership_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE live boolean; firm text; checked_at timestamptz := clock_timestamp();
BEGIN
  firm := NULLIF(current_setting('stridebrain.organization_id',true),'');
  IF firm IS NULL THEN RETURN false; END IF;
  SELECT true INTO live
  FROM public."AuthSession" s
  JOIN public."AuthUser" u ON u.id=s."userId"
  JOIN public."IdentityLink" l ON l."authUserId"=u.id
  WHERE s.id=session_id AND s."expiresAt">checked_at
    AND s."createdAt">checked_at-interval '30 days'
    AND u."emailVerified"=true
    AND l."organizationId"=firm AND l."personId"=person_id
    AND (NULLIF(s."selectedMembershipId",'') IS NULL OR s."selectedMembershipId"=membership_id)
  FOR SHARE OF s,u,l;
  RETURN COALESCE(live,false);
EXCEPTION WHEN insufficient_privilege THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.stridebrain_session_is_live(text,text,text) FROM PUBLIC, stridebrain_identity;
GRANT EXECUTE ON FUNCTION public.stridebrain_session_is_live(text,text,text) TO stridebrain_app;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.stridebrain_session_is_live(text,text,text) FROM %I',r);
    END IF;
  END LOOP;
END $$;
