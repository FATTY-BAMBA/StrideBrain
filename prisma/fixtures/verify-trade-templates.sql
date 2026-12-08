DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM "Organization" WHERE "tradeTemplate"->>'key' IS NULL) THEN RAISE EXCEPTION 'trade template missing'; END IF;
 IF (SELECT count(*) FROM "Project" WHERE "organizationId"='org_chengguang') <> 7 THEN RAISE EXCEPTION 'print order fixture count'; END IF;
 IF EXISTS(SELECT 1 FROM "Project" WHERE "organizationId"='org_chengguang' AND ("areaQuantity" IS NOT NULL OR "areaUnit" IS NOT NULL OR "locationCity" IS NOT NULL OR subtype <> 'print-order')) THEN RAISE EXCEPTION 'print order design fields'; END IF;
 IF EXISTS(SELECT 1 FROM "FirmWorkCategory" WHERE "organizationId"='org_chengguang') THEN RAISE EXCEPTION 'print pricing categories invented'; END IF;
 IF EXISTS(SELECT 1 FROM "Project" WHERE "organizationId"='org_chengguang' AND stage='COMPLETE' AND "templateSnapshot" IS NULL) THEN RAISE EXCEPTION 'finished presentation missing'; END IF;
END $$;
