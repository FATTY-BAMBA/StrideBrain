import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { ManageTradeTemplate } from "@/modules/trade-templates/application/manage-template";
import { PrismaTradeTemplateRepository } from "@/repositories/prisma/prisma-trade-template-repository";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
vi.mock("server-only", () => ({}));
const test = process.env.DATABASE_URL ? it : it.skip;
const exec = promisify(execFile);
test("full CLI reload covers every used tenant table and preserves other synthetic firms", async () => {
  const db = await assistantDatabase();
  const cli = (script: string) =>
    exec("npm", ["run", script], {
      env: {
        ...process.env,
        DATABASE_URL: process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!,
        STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC",
      },
      timeout: 90000,
      maxBuffer: 4 * 1024 * 1024,
    });
  try {
    await cli("db:seed");
    // The canonical fixtures insert the existing business records, including a
    // confirmed Northern proposal/action/receipt. Populate every remaining base
    // table, then assert coverage from PostgreSQL's catalog rather than a fixed list.
    await db.sql.query(`
      INSERT INTO "ArtworkUpload" (id,"organizationId","projectId","membershipId","fileName","mimeType","sizeBytes","objectPath","expiresAt") SELECT 'used_upload','org_horizon',id,'membership_horizon_admin','synthetic.pdf','application/pdf',100,'org/org_horizon/used-upload',now()+interval '2 hours' FROM "Project" WHERE "organizationId"='org_horizon' LIMIT 1;
      INSERT INTO "ArtworkVersion" (id,"organizationId","projectId","versionNumber","fileName","externalUrl","uploadedBy") SELECT 'used_artwork','org_horizon',id,1,'Synthetic link','https://example.invalid/synthetic','membership_horizon_admin' FROM "Project" WHERE "organizationId"='org_horizon' LIMIT 1;
      INSERT INTO "AssistantTurnTiming" (id,"organizationId","membershipId","requestId","startedAt","completedAt","serverDurationMs") VALUES
       ('used_timing','org_horizon','membership_horizon_admin','used-turn',now(),now(),1),
       ('preserved_timing','org_chengguang','membership_chengguang_owner','preserved-turn',now(),now(),1);
      INSERT INTO "AssistantUsage" (id,"organizationId","membershipId","requestId",provider,model,outcome) VALUES
       ('used_usage','org_horizon','membership_horizon_admin','used-turn','synthetic','synthetic','ANSWERED');
      INSERT INTO "ComparisonClaim" (id,"organizationId","comparisonRunId","claimKey","claimType","titleEn","titleZhTw",value,"evidenceReferenceIds")
       SELECT 'used_claim',"organizationId",id,'used-claim','STRUCTURAL','Synthetic claim','合成發現','{}',ARRAY[]::text[] FROM "ComparisonRun" WHERE "organizationId"='org_northern' LIMIT 1;
      INSERT INTO "EconomicsObservationDecision" (id,"organizationId","enrichmentRunId","projectId","decisionKey","observationId","observationType","authorityState",included,"reasonCodes","evidenceReferenceIds")
       SELECT 'used_decision',"organizationId",id,"activeProjectId",'used-decision','synthetic-observation','QUOTED_PRICE','OBSERVED',false,ARRAY['SYNTHETIC'],ARRAY[]::text[] FROM "EconomicsEnrichmentRun" WHERE "organizationId"='org_northern' LIMIT 1;
      INSERT INTO "AuthUser" (id,name,email,"updatedAt") VALUES ('used_user','Synthetic','reload@example.invalid',now());
      INSERT INTO "IdentityLink" (id,"organizationId","personId","authUserId") VALUES ('used_identity','org_horizon','person_horizon_admin','used_user');
      INSERT INTO "QuoteSection" (id,"organizationId","quoteVersionId",position,title)
       SELECT 'used_section',"organizationId",id,1,'Synthetic section' FROM "QuoteVersion" WHERE "organizationId"='org_horizon' AND status='DRAFT' LIMIT 1;
    `);
    // #98 history is an AuditEvent, not a separate table. Exercise the real write.
    for (const member of ["membership_horizon_admin", "membership_chengguang_owner"]) {
      const actor = await db.actor(member),
        template = tradeTemplate(actor.firmLists);
      expect(
        await new ManageTradeTemplate(
          new PrismaTradeTemplateRepository(getFirmPrismaClient(actor)),
        ).execute(actor, template, randomUUID()),
      ).toEqual({ kind: "SAVED" });
    }
    const tables = await db.sql.query<{ table_name: string }>(
      `SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING (table_catalog,table_schema,table_name) WHERE c.table_schema='public' AND c.column_name='organizationId' AND t.table_type='BASE TABLE' ORDER BY c.table_name`,
    );
    for (const { table_name } of tables.rows) {
      const count = await db.sql.query(
        `SELECT count(*)::int AS n FROM "${table_name}" WHERE "organizationId" IN ('org_horizon','org_northern')`,
      );
      expect(count.rows[0].n, `used-table coverage: ${table_name}`).toBeGreaterThan(0);
    }
    expect(
      (
        await db.sql.query(
          `SELECT count(*)::int AS n FROM "AuditEvent" WHERE "organizationId"='org_horizon' AND "eventType"='TRADE_TEMPLATE_UPDATED'`,
        )
      ).rows[0].n,
    ).toBe(1);
    const preserved = (
      await db.sql.query(`SELECT "tradeTemplate" FROM "Organization" WHERE id='org_chengguang'`)
    ).rows[0];
    await cli("db:seed");
    await cli("db:verify");
    expect(
      (await db.sql.query(`SELECT id FROM "AssistantTurnTiming" WHERE id='used_timing'`)).rows,
    ).toEqual([]);
    expect(
      (await db.sql.query(`SELECT id FROM "AssistantUsage" WHERE id='used_usage'`)).rows,
    ).toEqual([]);
    expect(
      (await db.sql.query(`SELECT id FROM "AssistantTurnTiming" WHERE id='preserved_timing'`)).rows,
    ).toHaveLength(1);
    expect(
      (await db.sql.query(`SELECT "tradeTemplate" FROM "Organization" WHERE id='org_chengguang'`))
        .rows[0],
    ).toEqual(preserved);
    expect(
      (
        await db.sql.query(
          `SELECT id FROM "AuditEvent" WHERE "organizationId"='org_chengguang' AND "eventType"='TRADE_TEMPLATE_UPDATED'`,
        )
      ).rows,
    ).toHaveLength(1);
    const disabled = await db.sql.query(
      `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='D'`,
    );
    expect(disabled.rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 180000);

test("reset covers restrictive foreign keys into tenant roots", async () => {
  const db = await assistantDatabase();
  try {
    const reset = readFileSync("prisma/fixtures/horizon-atelier.sql", "utf8");
    const keys = await db.sql.query<{ child: string; parent: string }>(
      `SELECT child.relname AS child,parent.relname AS parent FROM pg_constraint c JOIN pg_class child ON child.oid=c.conrelid JOIN pg_class parent ON parent.oid=c.confrelid WHERE c.contype='f' AND parent.relnamespace='public'::regnamespace AND parent.relname IN ('Organization','Membership','Person','Project') AND c.confdeltype IN ('r','a') ORDER BY 1,2`,
    );
    expect(keys.rows.length).toBeGreaterThan(0);
    for (const { child, parent } of keys.rows) {
      expect(reset, `${child} -> ${parent} needs ordered cleanup`).toContain(
        `DELETE FROM "${child}" WHERE "organizationId" IN (`,
      );
      expect(reset.indexOf(`DELETE FROM "${child}"`)).toBeLessThan(
        reset.indexOf('DELETE FROM "Organization"'),
      );
    }
  } finally {
    await db.close();
  }
});
