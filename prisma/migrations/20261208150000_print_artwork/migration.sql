CREATE TABLE "ArtworkUpload" (
 id text PRIMARY KEY, "organizationId" text NOT NULL, "projectId" text NOT NULL,
 "membershipId" text NOT NULL, "fileName" varchar(200) NOT NULL, "mimeType" varchar(200) NOT NULL,
 "sizeBytes" integer NOT NULL CHECK ("sizeBytes">0 AND "sizeBytes"<=524288000),
 "objectPath" text NOT NULL UNIQUE, "expiresAt" timestamptz NOT NULL,
 "cancelledAt" timestamptz, "recordedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,"organizationId"), FOREIGN KEY ("projectId","organizationId") REFERENCES "Project"(id,"organizationId") ON DELETE CASCADE
);
CREATE TABLE "ArtworkVersion" (
 id text PRIMARY KEY, "organizationId" text NOT NULL, "projectId" text NOT NULL,
 "versionNumber" integer NOT NULL CHECK ("versionNumber">0), "fileName" varchar(200) NOT NULL,
 "mimeType" varchar(200), "sizeBytes" integer, "objectPath" text UNIQUE, "externalUrl" varchar(2048),
 "uploadedBy" text NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now(),
 approved boolean NOT NULL DEFAULT false, "approvedBy" text, "approvedAt" timestamptz,
 "removalRequestedAt" timestamptz, "removedAt" timestamptz,
 UNIQUE(id,"organizationId"), UNIQUE("organizationId","projectId","versionNumber"),
 FOREIGN KEY ("projectId","organizationId") REFERENCES "Project"(id,"organizationId") ON DELETE CASCADE,
 CHECK (("objectPath" IS NOT NULL AND "externalUrl" IS NULL AND "sizeBytes">0) OR ("objectPath" IS NULL AND "externalUrl" LIKE 'https://%')),
 CHECK (NOT approved OR ("approvedBy" IS NOT NULL AND "approvedAt" IS NOT NULL AND "removalRequestedAt" IS NULL AND "removedAt" IS NULL))
);
CREATE UNIQUE INDEX artwork_one_approved ON "ArtworkVersion" ("organizationId","projectId") WHERE approved;
DO $$ DECLARE t text; r text; BEGIN
 FOREACH t IN ARRAY ARRAY['ArtworkUpload','ArtworkVersion'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON %I TO stridebrain_app',t);
  EXECUTE format('CREATE POLICY firm_scope ON %I TO stridebrain_app USING ("organizationId"=NULLIF(current_setting(''stridebrain.organization_id'',true),'''')) WITH CHECK ("organizationId"=NULLIF(current_setting(''stridebrain.organization_id'',true),''''))',t);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON %I FROM %I',t,r); END IF;
  END LOOP;
 END LOOP;
END $$;

-- Finalized bytes/identity cannot be repointed; removal retains the version record.
CREATE FUNCTION protect_artwork_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW.id,NEW."organizationId",NEW."projectId",NEW."versionNumber",NEW."fileName",NEW."mimeType",NEW."sizeBytes",NEW."objectPath",NEW."externalUrl",NEW."uploadedBy",NEW."createdAt")
 IS DISTINCT FROM ROW(OLD.id,OLD."organizationId",OLD."projectId",OLD."versionNumber",OLD."fileName",OLD."mimeType",OLD."sizeBytes",OLD."objectPath",OLD."externalUrl",OLD."uploadedBy",OLD."createdAt") THEN
 RAISE EXCEPTION 'ARTWORK_VERSION_IMMUTABLE';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER artwork_version_immutable BEFORE UPDATE ON "ArtworkVersion" FOR EACH ROW EXECUTE FUNCTION protect_artwork_version();

REVOKE ALL ON FUNCTION protect_artwork_version() FROM PUBLIC, stridebrain_app, stridebrain_identity;
