DO $$ BEGIN
 IF (SELECT count(*) FROM "ArtworkVersion" WHERE "organizationId"='org_chengguang' AND "projectId"='prj_chengguang_1')<>2 THEN RAISE EXCEPTION 'ARTWORK_SEED_VERSIONS'; END IF;
 IF NOT EXISTS(SELECT 1 FROM "ArtworkVersion" WHERE id='artwork_chengguang_v2' AND approved) THEN RAISE EXCEPTION 'ARTWORK_SEED_APPROVAL'; END IF;
 IF EXISTS(SELECT 1 FROM "ArtworkVersion" WHERE "projectId"='prj_chengguang_3') THEN RAISE EXCEPTION 'ARTWORK_SEED_EMPTY'; END IF;
END $$;
