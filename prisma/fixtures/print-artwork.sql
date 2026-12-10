BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM "Organization" WHERE "dataClassification"='TENANT_PRIVATE') THEN RAISE EXCEPTION 'SYNTHETIC_FIXTURE_RESET_REFUSED'; END IF;
 IF to_regclass('public."ArtworkVersion"') IS NULL THEN RETURN; END IF;
 -- Byte objects are provisioned by the explicit synthetic-only storage fixture command.
 INSERT INTO "ArtworkVersion" (id,"organizationId","projectId","versionNumber","fileName","mimeType","sizeBytes","objectPath","uploadedBy",approved,"approvedBy","approvedAt") VALUES
 ('artwork_chengguang_v1','org_chengguang','prj_chengguang_1',1,'synthetic-v1.pdf','application/pdf',604,'org/org_chengguang/orders/prj_chengguang_1/artwork_chengguang_v1/synthetic-v1.pdf','membership_chengguang_owner',false,NULL,NULL),
 ('artwork_chengguang_v2','org_chengguang','prj_chengguang_1',2,'synthetic-v2.pdf','application/pdf',604,'org/org_chengguang/orders/prj_chengguang_1/artwork_chengguang_v2/synthetic-v2.pdf','membership_chengguang_owner',true,'membership_chengguang_owner','2026-12-08T00:00:00Z') ON CONFLICT DO NOTHING;
 INSERT INTO "ArtworkVersion" (id,"organizationId","projectId","versionNumber","fileName","externalUrl","uploadedBy") VALUES
 ('artwork_chengguang_link','org_chengguang','prj_chengguang_2',1,'Synthetic external artwork','https://example.invalid/synthetic-artwork','membership_chengguang_owner') ON CONFLICT DO NOTHING;
END $$;
COMMIT;
