DO $$ BEGIN
 IF current_user <> 'stridebrain_operator' OR session_user <> 'stridebrain_operator'
 OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=current_user AND NOT rolsuper AND rolbypassrls AND rolcreaterole)
 OR NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='stridebrain_production' AND nspowner=(SELECT oid FROM pg_roles WHERE rolname=current_user))
 THEN RAISE EXCEPTION 'COMPANY_CREATE_REFUSED'; END IF;
 IF EXISTS (SELECT 1 FROM public."Organization" WHERE "dataClassification" <> 'TENANT_PRIVATE')
 THEN RAISE EXCEPTION 'COMPANY_CREATE_REFUSED'; END IF;
END $$;
