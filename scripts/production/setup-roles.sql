-- Product Director only, on the new production database, as its bootstrap administrator.
-- No credentials are set here. Existing migrations remain the authority for object grants.
BEGIN;
DO $$
DECLARE r text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='stridebrain_operator') THEN
    CREATE ROLE stridebrain_operator LOGIN INHERIT NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='stridebrain_operator' AND
      (rolsuper OR rolcreatedb OR NOT rolcreaterole OR rolreplication OR NOT rolbypassrls OR NOT rolcanlogin)) THEN
    RAISE EXCEPTION 'OPERATOR_ROLE_SHAPE_INVALID';
  END IF;
  -- The bootstrap administrator needs membership to manage this owner's defaults on PostgreSQL 16+.
  EXECUTE format('GRANT stridebrain_operator TO %I WITH INHERIT TRUE, SET TRUE',current_user);
  EXECUTE format('GRANT CREATE ON DATABASE %I TO stridebrain_operator',current_database());
  FOREACH r IN ARRAY ARRAY['stridebrain_app','stridebrain_identity'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',r);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r AND
        (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
      RAISE EXCEPTION 'GROUP_ROLE_SHAPE_INVALID';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r||'_login') THEN
      EXECUTE format('CREATE ROLE %I LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',r||'_login');
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r||'_login' AND
        (NOT rolcanlogin OR NOT rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
      RAISE EXCEPTION 'LOGIN_ROLE_SHAPE_INVALID';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_auth_members m JOIN pg_roles member ON member.oid=m.member
        JOIN pg_roles parent ON parent.oid=m.roleid
        WHERE member.rolname=r||'_login' AND (parent.rolname<>r OR m.admin_option)) THEN
      RAISE EXCEPTION 'LOGIN_MEMBERSHIP_INVALID';
    END IF;
    EXECUTE format('GRANT %I TO %I',r,r||'_login');
    EXECUTE format('GRANT %I TO stridebrain_operator WITH ADMIN OPTION',r);
  END LOOP;
END $$;
-- An empty, operator-owned schema marks this database before any tenant exists.
CREATE SCHEMA IF NOT EXISTS stridebrain_production AUTHORIZATION stridebrain_operator;
REVOKE ALL ON SCHEMA stridebrain_production FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO stridebrain_operator;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE stridebrain_operator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I',r);
      EXECUTE format('REVOKE ALL ON SCHEMA public FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE stridebrain_operator IN SCHEMA public REVOKE ALL ON TABLES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE stridebrain_operator IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I',r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE stridebrain_operator IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I',r);
    END IF;
  END LOOP;
END $$;
COMMIT;
