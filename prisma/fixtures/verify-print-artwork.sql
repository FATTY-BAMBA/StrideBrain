DO $$ BEGIN
 -- Versions and approvals can change through normal use. Verify the seed's own
 -- immutable identities, not a total or an approval that a person may remove.
 IF EXISTS(SELECT 1 FROM (VALUES
  ('artwork_chengguang_v1','prj_chengguang_1',1,'synthetic-v1.pdf'),
  ('artwork_chengguang_v2','prj_chengguang_1',2,'synthetic-v2.pdf'),
  ('artwork_chengguang_link','prj_chengguang_2',1,'Synthetic external artwork')
 ) f(id,project_id,version_number,file_name) WHERE NOT EXISTS (
  SELECT 1 FROM "ArtworkVersion" v WHERE v.id=f.id AND v."organizationId"='org_chengguang'
   AND v."projectId"=f.project_id AND v."versionNumber"=f.version_number AND v."fileName"=f.file_name
 )) THEN RAISE EXCEPTION 'ARTWORK_SEED_VERSIONS'; END IF;
 -- Approval integrity applies to every version, including later uploads.
 IF EXISTS(SELECT 1 FROM "ArtworkVersion" WHERE approved AND
   ("approvedBy" IS NULL OR "approvedAt" IS NULL OR "removedAt" IS NOT NULL))
 THEN RAISE EXCEPTION 'ARTWORK_APPROVAL_INVALID'; END IF;
END $$;
