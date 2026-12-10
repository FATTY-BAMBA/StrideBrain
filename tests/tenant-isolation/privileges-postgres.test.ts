import { Client } from "pg";
import { expect, it } from "vitest";
const test = process.env.DATABASE_URL ? it : it.skip;
const firmTables = [
  "FirmClientType",
  "FirmJobType",
  "FirmJobTypeRelation",
  "FirmQuoteUnit",
  "FirmWorkCategory",
  "Person",
  "Membership",
  "MembershipCapabilityGrant",
  "DemoSession",
  "ProjectAssignment",
  "Client",
  "Project",
  "ProjectScope",
  "Supplier",
  "Material",
  "ProjectSupplier",
  "ProjectMaterial",
  "Document",
  "DocumentVersion",
  "EvidenceReference",
  "EvidenceConflict",
  "QuoteDocumentDetails",
  "Quote",
  "QuoteVersion",
  "QuoteSection",
  "QuoteItem",
  "ForecastCostVersion",
  "ForecastCostLine",
  "ProjectCostVersion",
  "CostLine",
  "SupplierOffer",
  "SupplierOfferItem",
  "IntelligenceRun",
  "ComparisonRun",
  "ComparisonCandidate",
  "ComparisonFactor",
  "ComparisonClaim",
  "EconomicsEnrichmentRun",
  "EconomicsObservationDecision",
  "ProposedAction",
  "Action",
  "InternalReviewReceipt",
  "AuditEvent",
  "AssistantUsage",
  "AssistantTurnTiming",
  "IdentityLink",
];
const functions = [
  "stridebrain_reject_immutable_change()",
  "stridebrain_guard_internal_review_action()",
  "stridebrain_guard_internal_review_proposal()",
  "stridebrain_issued_quote_immutable()",
  "stridebrain_issued_quote_item_immutable()",
  "sb_price_identity(text)",
];
test("complete runtime table, column and function privilege allowlist", async () => {
  const owner = new Client({ connectionString: process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL });
  await owner.connect();
  try {
    for (const role of ["stridebrain_app", "stridebrain_identity"]) {
      const tables = await owner.query(
        `SELECT c.relname name,a.privilege_type privilege FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE n.nspname='public' AND c.relkind IN ('r','v','m','p') AND (a.grantee=0 OR a.grantee=$1::regrole)`,
        [role],
      );
      const expected: string[] = [];
      const add = (table: string, privileges: string[]) =>
        privileges.forEach((p) => expected.push(table + ":" + p));
      if (role === "stridebrain_app") {
        firmTables.forEach((t) => add(t, ["SELECT", "INSERT", "UPDATE", "DELETE"]));
        for (const table of ["ArtworkUpload", "ArtworkVersion"])
          add(table, ["SELECT", "INSERT", "UPDATE"]);
        add("Organization", ["SELECT", "UPDATE"]);
        add("IssuedQuotePrice", ["SELECT"]);
      } else {
        [
          "AuthUser",
          "AuthSession",
          "AuthAccount",
          "AuthVerification",
          "AuthRateLimit",
          "SignInCounter",
        ].forEach((t) => add(t, ["SELECT", "INSERT", "UPDATE", "DELETE"]));
        [
          "Organization",
          "Person",
          "Membership",
          "MembershipCapabilityGrant",
          "ProjectAssignment",
        ].forEach((t) => add(t, ["SELECT"]));
        add("IdentityLink", ["SELECT", "INSERT"]);
        add("DemoSession", ["SELECT", "INSERT", "UPDATE"]);
        add("AuditEvent", ["INSERT"]);
      }
      expect(tables.rows.map((r) => r.name + ":" + r.privilege).sort()).toEqual(expected.sort());
      const columns = await owner.query(
        `SELECT c.relname name,col.attname column,a.privilege_type privilege FROM pg_attribute col JOIN pg_class c ON c.oid=col.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(col.attacl) a WHERE n.nspname='public' AND (a.grantee=0 OR a.grantee=$1::regrole)`,
        [role],
      );
      expect(columns.rows.map((r) => r.name + ":" + r.column + ":" + r.privilege).sort()).toEqual(
        role === "stridebrain_app"
          ? []
          : [
              "Membership:invitationStatus:UPDATE",
              "Membership:joinedAt:UPDATE",
              "Membership:updatedAt:UPDATE",
            ],
      );
      const fns = await owner.query(
        `SELECT p.oid::regprocedure::text name FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND has_function_privilege($1,p.oid,'EXECUTE')`,
        [role],
      );
      expect(fns.rows.map((r) => r.name).sort()).toEqual(
        [
          ...functions,
          ...(role === "stridebrain_app" ? ["stridebrain_session_is_live(text,text,text)"] : []),
        ].sort(),
      );
    }
  } finally {
    await owner.end();
  }
});
test("direct destructive and role-changing operations are refused", async () => {
  for (const [url, statements] of [
    [process.env.DATABASE_URL, [`DELETE FROM "Organization" WHERE id='org_horizon'`]],
    [
      process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL,
      [
        ...["Organization", "Person", "MembershipCapabilityGrant", "ProjectAssignment"].flatMap(
          (t) => [
            `DELETE FROM "${t}" WHERE false`,
            `UPDATE "${t}" SET id=id WHERE false`,
            `INSERT INTO "${t}" DEFAULT VALUES`,
          ],
        ),
        `UPDATE "Membership" SET role='ORGANIZATION_ADMIN' WHERE id='membership_horizon_mei'`,
      ],
    ],
  ] as const) {
    const db = new Client({ connectionString: url });
    await db.connect();
    try {
      await db.query("BEGIN");
      await db.query("SELECT set_config('stridebrain.organization_id','org_horizon',true)");
      for (const statement of statements) {
        await db.query("SAVEPOINT denied");
        await expect(db.query(statement)).rejects.toMatchObject({ code: "42501" });
        await db.query("ROLLBACK TO denied");
      }
      await db.query("ROLLBACK");
    } finally {
      await db.end();
    }
  }
});
