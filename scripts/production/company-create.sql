WITH input AS (SELECT convert_from(decode($1,'hex'),'UTF8')::jsonb AS v),
company AS (
 INSERT INTO "Organization" (id,"businessKey","nameEn","nameZhTw","tradeTemplate","dataClassification","updatedAt")
 SELECT v->>'organizationId',v->>'businessKey',v->>'nameEn',v->>'nameZhTw',v->'template','TENANT_PRIVATE',now() FROM input ON CONFLICT ("businessKey") DO NOTHING RETURNING id
), person AS (
 INSERT INTO "Person" (id,"organizationId","businessKey","nameEn","nameZhTw",email,"updatedAt")
 SELECT v->>'personId',company.id,'person-'||(v->>'personId'),v->>'ownerName',v->>'ownerName',v->>'ownerEmail',now() FROM input,company RETURNING id
), membership AS (
 INSERT INTO "Membership" (id,"organizationId","personId",role,"invitationStatus","invitationEmailStatus","invitedAt","updatedAt")
 SELECT v->>'membershipId',company.id,person.id,'ORGANIZATION_ADMIN','INVITED','NOT_SENT',now(),now() FROM input,company,person RETURNING id
), jobtypes AS (
 INSERT INTO "FirmJobType" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder",active,"updatedAt")
 SELECT x->>'id',company.id,x->>'key',x->>'nameEn',x->>'nameZhTw',(x->>'sortOrder')::int,(x->>'active')::boolean,now() FROM input,company,jsonb_array_elements(v->'jobTypes') x RETURNING id
), units AS (
 INSERT INTO "FirmQuoteUnit" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder",active,"updatedAt")
 SELECT x->>'id',company.id,x->>'key',x->>'nameEn',x->>'nameZhTw',(x->>'sortOrder')::int,(x->>'active')::boolean,now() FROM input,company,jsonb_array_elements(v->'quoteUnits') x
), clients AS (
 INSERT INTO "FirmClientType" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder",active,"updatedAt")
 SELECT x->>'id',company.id,x->>'key',x->>'nameEn',x->>'nameZhTw',(x->>'sortOrder')::int,(x->>'active')::boolean,now() FROM input,company,jsonb_array_elements(v->'clientTypes') x
), categories AS (
 INSERT INTO "FirmWorkCategory" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder",active,"scopeSelectable",aliases,"pricedUnderId","updatedAt")
 SELECT x->>'id',company.id,x->>'key',x->>'nameEn',x->>'nameZhTw',(x->>'sortOrder')::int,(x->>'active')::boolean,(x->>'scopeSelectable')::boolean,ARRAY(SELECT jsonb_array_elements_text(x->'aliases')),x->>'pricedUnderId',now() FROM input,company,jsonb_array_elements(v->'workCategories') x
), relations AS (
 INSERT INTO "FirmJobTypeRelation" (id,"organizationId","fromTypeId","toTypeId")
 SELECT x->>'id',company.id,x->>'fromTypeId',x->>'toTypeId' FROM input,company,jsonb_array_elements(v->'jobTypeRelations') x
), audit AS (
 INSERT INTO "AuditEvent" (id,"organizationId","eventType","requestId","idempotencyKey",payload,result)
 SELECT v->>'auditId',company.id,'COMPANY_CREATED',v->>'requestId','company-create:'||(v->>'businessKey'),jsonb_build_object('operator',session_user,'businessKey',v->>'businessKey','templateKey',v->'template'->>'key','ownerMembershipId',membership.id),'SUCCESS' FROM input,company,membership
)
SELECT CASE WHEN EXISTS (SELECT 1 FROM company) THEN 'COMPANY_CREATED' ELSE 'REFUSED_BUSINESS_KEY_TAKEN' END
