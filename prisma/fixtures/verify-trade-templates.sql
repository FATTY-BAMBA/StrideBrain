DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM "Organization" WHERE "tradeTemplate"->>'key' IS NULL) THEN RAISE EXCEPTION 'trade template missing'; END IF;
 -- These seven seed identities must exist; app-created orders are independent.
 IF EXISTS(SELECT 1 FROM generate_series(1,7) n WHERE NOT EXISTS (
   SELECT 1 FROM "Project" p WHERE p.id='prj_chengguang_'||n
    AND p."organizationId"='org_chengguang' AND p."businessKey"='CG-ORDER-'||lpad(n::text,3,'0')
    AND p."comparisonClass"='NONE' AND p.subtype='print-order'
 )) THEN RAISE EXCEPTION 'print order fixtures missing'; END IF;
 IF EXISTS(SELECT 1 FROM "Project" WHERE "organizationId"='org_chengguang' AND ("areaQuantity" IS NOT NULL OR "areaUnit" IS NOT NULL OR "locationCity" IS NOT NULL OR subtype <> 'print-order')) THEN RAISE EXCEPTION 'print order design fields'; END IF;
 IF EXISTS(SELECT 1 FROM "FirmWorkCategory" WHERE "organizationId"='org_chengguang') THEN RAISE EXCEPTION 'print pricing categories invented'; END IF;
 IF EXISTS(SELECT 1 FROM "Project" WHERE "organizationId"='org_chengguang' AND stage='COMPLETE' AND "templateSnapshot" IS NULL) THEN RAISE EXCEPTION 'finished presentation missing'; END IF;
 -- Reused fixtures can contain owner edits or empty values. Validate policy and choice domains.
 IF EXISTS (SELECT 1 FROM "Organization" WHERE "tradeTemplate"->>'key' IN ('print-shop','industrial-print')
   AND NOT ("tradeTemplate"->'fields' @> '[{"key":"paymentStatus","type":"choice","assistant":false},{"key":"invoiceStatus","type":"choice","assistant":false}]'::jsonb))
 THEN RAISE EXCEPTION 'print status fields missing'; END IF;
 IF EXISTS (SELECT 1 FROM "Project" WHERE "organizationId"='org_chengguang' AND
   ("templateValues"->>'paymentStatus' NOT IN ('','unpaid','deposit','paid')
    OR "templateValues"->>'invoiceStatus' NOT IN ('','not-issued','issued')))
 THEN RAISE EXCEPTION 'invalid print status choice'; END IF;
END $$;
