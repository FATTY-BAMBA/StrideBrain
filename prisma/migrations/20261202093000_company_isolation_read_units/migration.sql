REVOKE INSERT, DELETE ON public."Organization" FROM stridebrain_app;
REVOKE INSERT, UPDATE, DELETE ON public."Organization", public."Person", public."MembershipCapabilityGrant", public."ProjectAssignment" FROM stridebrain_identity;
REVOKE INSERT, UPDATE, DELETE ON public."Membership" FROM stridebrain_identity;
GRANT UPDATE ("invitationStatus", "joinedAt", "updatedAt") ON public."Membership" TO stridebrain_identity;
REVOKE UPDATE, DELETE ON public."IdentityLink" FROM stridebrain_identity;
REVOKE DELETE ON public."DemoSession" FROM stridebrain_identity;
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables meta USING (table_schema,table_name)
    WHERE c.table_schema='public' AND c.column_name='organizationId' AND meta.table_type='BASE TABLE'
  LOOP
    EXECUTE format('ALTER POLICY firm_scope ON public.%I USING ("organizationId" = (SELECT NULLIF(current_setting(''stridebrain.organization_id'',true),''''))) WITH CHECK ("organizationId" = (SELECT NULLIF(current_setting(''stridebrain.organization_id'',true),'''')))',t.table_name);
  END LOOP;
  ALTER POLICY firm_scope ON public."Organization"
    USING (id=(SELECT NULLIF(current_setting('stridebrain.organization_id',true),'')))
    WITH CHECK (id=(SELECT NULLIF(current_setting('stridebrain.organization_id',true),'')));
END $$;
