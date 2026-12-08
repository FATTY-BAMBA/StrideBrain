-- Existing tenant isolation applies to these Organization and Project columns.
ALTER TABLE "Organization" ADD COLUMN "tradeTemplate" jsonb NOT NULL DEFAULT '{"key":"interior-design","revision":1,"jobNameEn":"Job","jobNameZhTw":"專案","usesArea":true,"comparisonType":"COMMERCIAL_INTERIOR_FIT_OUT","initialStage":"QUOTE_REVIEW","defaultSubtype":null,"fields":[{"key":"name","labelEn":"Job name","labelZhTw":"專案名稱","type":"text","required":true,"hidden":false,"order":0,"locked":true,"binding":"name"},{"key":"subtype","labelEn":"Job type","labelZhTw":"專案類型","type":"choice","required":true,"hidden":false,"order":1,"locked":true,"binding":"subtype"},{"key":"areaQuantity","labelEn":"Area","labelZhTw":"面積","type":"decimal","required":true,"hidden":false,"order":2,"locked":true,"binding":"areaQuantity"},{"key":"locationCity","labelEn":"City","labelZhTw":"縣市","type":"choice","required":true,"hidden":false,"order":3,"locked":true,"binding":"locationCity"},{"key":"locationDistrict","labelEn":"District","labelZhTw":"行政區","type":"text","required":false,"hidden":false,"order":4,"locked":false,"binding":"locationDistrict"},{"key":"scopeCategoryIds","labelEn":"Scope categories","labelZhTw":"施作範圍","type":"multi-choice","required":true,"hidden":false,"order":5,"locked":true,"binding":"scopeCategoryIds"}],"stages":[{"key":"inquiry","labelEn":"Inquiry","labelZhTw":"詢問"},{"key":"quote","labelEn":"Quote","labelZhTw":"報價"},{"key":"confirmed","labelEn":"Confirmed","labelZhTw":"確認"},{"key":"work","labelEn":"Work","labelZhTw":"執行"},{"key":"closed","labelEn":"Closed","labelZhTw":"結案"}]}'::jsonb;
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_trade_template_object" CHECK (jsonb_typeof("tradeTemplate") = 'object');
ALTER TABLE "Project" ALTER COLUMN "areaQuantity" DROP NOT NULL, ALTER COLUMN "areaUnit" DROP NOT NULL, ALTER COLUMN "locationCity" DROP NOT NULL;
ALTER TABLE "Project" ADD COLUMN "templateValues" jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN "templateSnapshot" jsonb;
ALTER TABLE "Project" ADD CONSTRAINT "Project_template_values_object" CHECK (jsonb_typeof("templateValues") = 'object' AND octet_length("templateValues"::text) <= 65536);
UPDATE "Project" p SET "templateSnapshot" = o."tradeTemplate" FROM "Organization" o WHERE o.id = p."organizationId" AND (p.stage = 'COMPLETE' OR p.status IN ('COMPLETED','CLOSED','ARCHIVED'));
-- Freeze presentation exactly once on finishing. Renames never rewrite finished records.
CREATE FUNCTION sb_freeze_trade_template() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF (NEW.stage = 'COMPLETE' OR NEW.status IN ('COMPLETED','CLOSED','ARCHIVED')) AND NEW."templateSnapshot" IS NULL THEN
    SELECT "tradeTemplate" INTO NEW."templateSnapshot" FROM "Organization" WHERE id = NEW."organizationId";
  END IF;
  IF TG_OP = 'UPDATE' AND OLD."templateSnapshot" IS NOT NULL AND (OLD.stage = 'COMPLETE' OR OLD.status IN ('COMPLETED','CLOSED','ARCHIVED')) THEN
    NEW."templateSnapshot" := OLD."templateSnapshot";
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER freeze_trade_template BEFORE INSERT OR UPDATE ON "Project" FOR EACH ROW EXECUTE FUNCTION sb_freeze_trade_template();

REVOKE ALL ON FUNCTION sb_freeze_trade_template() FROM PUBLIC;
