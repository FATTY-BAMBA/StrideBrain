import { roleBundle } from "../../src/modules/runtime-context/capabilities.ts";
import {
  permissionFingerprint,
  profileFingerprint,
  sha256,
} from "../../src/modules/comparisons/application/fingerprints.ts";
import { comparisonCityValue } from "../../src/modules/projects/domain/taiwan-cities.ts";

/** Synthetic jobs only in the trip harness's disposable database. No provider calls. */
export async function seedComparedHomeJobs(db) {
  const context = {
    organizationId: "org_horizon",
    membershipId: "membership_horizon_admin",
    role: "ORGANIZATION_ADMIN",
    capabilities: roleBundle("ORGANIZATION_ADMIN"),
    dataMode: "DEMO_SYNTHETIC",
  };
  for (let n = 1; n <= 10; n++) {
    const id = `home_trip_${n}`,
      key = `HOME-TRIP-${n}`,
      versionId = `${id}_version`;
    await db.query(
      `INSERT INTO "Project" SELECT (jsonb_populate_record(NULL::"Project", to_jsonb(p) || jsonb_build_object('id',$1::text,'businessKey',$2::text,'nameEn',$2::text,'nameZhTw',$2::text))).* FROM "Project" p WHERE id='prj_xinyi_026'`,
      [id, key],
    );
    await db.query(
      `INSERT INTO "ProjectScope" SELECT (jsonb_populate_record(NULL::"ProjectScope",to_jsonb(s)||jsonb_build_object('id',$1::text||id,'projectId',$1::text))).* FROM "ProjectScope" s WHERE "projectId"='prj_xinyi_026'`,
      [id],
    );
    await db.query(
      `INSERT INTO "Quote" (id,"organizationId","businessKey","projectId") VALUES ($1,'org_horizon',$1,$2)`,
      [`${id}_quote`, id],
    );
    await db.query(
      `INSERT INTO "QuoteVersion" SELECT (jsonb_populate_record(NULL::"QuoteVersion",to_jsonb(v)||jsonb_build_object('id',$1::text,'quoteId',$2::text))).* FROM "QuoteVersion" v WHERE id='qv_trip_draft'`,
      [versionId, `${id}_quote`],
    );
    await db.query(
      `INSERT INTO "QuoteItem" (id,"organizationId","quoteVersionId","lineNumber","categoryId","descriptionEn","descriptionZhTw",quantity,unit,"unitPrice",amount,"authorityState") SELECT $1::text||i.id,i."organizationId",$2,i."lineNumber",i."categoryId",i."descriptionEn",i."descriptionZhTw",i.quantity,i.unit,i."unitPrice",i.amount,i."authorityState" FROM "QuoteItem" i WHERE i."quoteVersionId"='qv_trip_draft'`,
      [id, versionId],
    );
    const {
      rows: [p],
    } = await db.query('SELECT * FROM "Project" WHERE id=$1', [id]);
    const {
      rows: [v],
    } = await db.query('SELECT * FROM "QuoteVersion" WHERE id=$1', [versionId]);
    const { rows: scopes } = await db.query(
      'SELECT "categoryId" FROM "ProjectScope" WHERE "projectId"=$1',
      [id],
    );
    const { rows: items } = await db.query(
      'SELECT "categoryId" FROM "QuoteItem" WHERE "quoteVersionId"=$1',
      [versionId],
    );
    const { rows: types } = await db.query(
      `SELECT t.key FROM "FirmJobType" f JOIN "FirmJobTypeRelation" r ON r."fromTypeId"=f.id JOIN "FirmJobType" t ON t.id=r."toTypeId" WHERE f."organizationId"=$1 AND f.key=$2`,
      [p.organizationId, p.subtype],
    );
    const profile = {
      ...p,
      location: {
        city: comparisonCityValue(p.locationCity, p.locationCityBeforeCanonicalization),
        district: p.locationDistrict ?? undefined,
      },
      areaValue: p.areaQuantity.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""),
      completedAt: p.completedAt?.toISOString().slice(0, 10),
      scopeCategoryIds: scopes.map((s) => s.categoryId),
      commercialCategoryIds: [...new Set(items.map((i) => i.categoryId).filter(Boolean))],
      materialIds: [],
      supplierIds: [],
      recordVersion: `${p.updatedAt.toISOString()}|${versionId}|${v.createdAt.toISOString()}`,
    };
    const activeContext = {
      projectKey: key,
      permissionFingerprint: permissionFingerprint(context, id),
      sourceFingerprint: profileFingerprint(profile),
      relatedTypeFingerprint: sha256({ relatedSubtypeKeys: types.map((t) => t.key).sort() }),
    };
    const comparison = {
      schemaVersion: "comparison-run-snapshot.v1",
      result: {
        version: "comparable-project-stage4.v1",
        run: { id },
        activeContext,
        matches: [],
        broaderMatches: [],
        defaultSelectedProjectKeys: [],
      },
    };
    const economics = {
      schemaVersion: "economics-enrichment-snapshot.v1",
      result: {
        version: "comparable-project-stage5.v1",
        run: { id: `${id}_economics`, comparisonRunId: id },
        accessScope: "FULL_ACTUAL",
        overall: {},
        categories: [],
        claims: [],
        evidenceBundles: [],
        selectedProjectKeys: [],
        supplierOffers: [],
      },
    };
    await db.query(
      `INSERT INTO "IntelligenceRun" (id,"organizationId","projectId","requestId",intent,status,"policyVersion","activeContextSnapshot") VALUES ($1,'org_horizon',$1,$1,'COMPARABLE_PROJECT_ANALYSIS','COMPLETED','trip-fixture',$2::jsonb)`,
      [id, JSON.stringify(activeContext)],
    );
    await db.query(
      `INSERT INTO "ComparisonRun" (id,"organizationId","intelligenceRunId","activeProjectId","activeQuoteVersionId","policyVersion","calculationVersion",status,"inputFingerprint","resultSnapshot") VALUES ($1,'org_horizon',$1,$1,$2,'trip-fixture','trip-fixture','PENDING','trip-fixture',$3::jsonb)`,
      [id, versionId, JSON.stringify(comparison)],
    );
    await db.query(
      `INSERT INTO "EconomicsEnrichmentRun" (id,"organizationId","comparisonRunId","activeProjectId",status,"accessScope","authorityPolicyVersion","calculationVersion","inputFingerprint","sourceFingerprint","permissionFingerprint","structuralResultFingerprint","resultSnapshot") VALUES ($1,'org_horizon',$2,$2,'COMPLETED','FULL_ACTUAL','trip-fixture','trip-fixture','trip-fixture',$3,$4,'trip-fixture',$5::jsonb)`,
      [
        `${id}_economics`,
        id,
        activeContext.sourceFingerprint,
        activeContext.permissionFingerprint,
        JSON.stringify(economics),
      ],
    );
  }
}
export async function setComparedHomeJobs(db, count) {
  if (![0, 1, 3, 10].includes(count)) throw Error("INVALID_HOME_COUNT");
  await db.query(
    `UPDATE "ComparisonRun" SET status = CASE WHEN id = ANY($1::text[]) THEN 'COMPLETED'::"RunStatus" ELSE 'PENDING'::"RunStatus" END WHERE id = ANY($2::text[])`,
    [
      Array.from({ length: count }, (_, i) => `home_trip_${i + 1}`),
      Array.from({ length: 10 }, (_, i) => `home_trip_${i + 1}`),
    ],
  );
}
