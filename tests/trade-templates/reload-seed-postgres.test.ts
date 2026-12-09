import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { fixturePaths } from "../database/lifecycle";
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { ManageTradeTemplate } from "@/modules/trade-templates/application/manage-template";
import { PrismaTradeTemplateRepository } from "@/repositories/prisma/prisma-trade-template-repository";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
vi.mock("server-only", () => ({}));
const test = process.env.DATABASE_URL ? it : it.skip;
const exec = promisify(execFile);
test("full CLI reload tolerates normal use and preserves print records", async () => {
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
  // Intermediate checks use the same canonical SQL without starting Prisma
  // nineteen times per pass. Both seed runs and final verification stay real CLI.
  const verifySql = async () => {
    for (const path of fixturePaths("db:verify")) await db.sql.query(readFileSync(path, "utf8"));
  };
  try {
    await cli("db:seed");
    await verifySql();
    // Normal use in preserved and reset firms. Verify before reseeding too: the
    // Horizon reset must not conceal a broken verifier for editable firm lists.
    await db.sql.query(`
      INSERT INTO "Project" (id,"organizationId","businessKey","clientId","nameEn","nameZhTw","comparisonClass",subtype,status,stage,"locationCity","areaQuantity","areaUnit","templateValues","updatedAt")
       VALUES ('preserved_print_order','org_chengguang','SYN-RELOAD-ORDER','client_chengguang_synthetic','Synthetic new order','合成新訂單','NONE','print-order','ACTIVE','QUOTE_REVIEW',NULL,NULL,NULL,'{"item":"Synthetic poster","quantity":"100"}',now());
      INSERT INTO "ArtworkVersion" (id,"organizationId","projectId","versionNumber","fileName","externalUrl","uploadedBy") VALUES
       ('preserved_artwork_v3','org_chengguang','prj_chengguang_1',3,'Synthetic third artwork','https://example.invalid/third-artwork','membership_chengguang_owner'),
       ('preserved_artwork_order3','org_chengguang','prj_chengguang_3',1,'Synthetic first artwork','https://example.invalid/first-artwork','membership_chengguang_owner');
      UPDATE "ArtworkVersion" SET approved=false,"approvedBy"=NULL,"approvedAt"=NULL WHERE id='artwork_chengguang_v2';
      INSERT INTO "FirmJobType" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder",active,"updatedAt") VALUES
       ('used_job_type','org_horizon','SYN-NEW-TYPE','Synthetic new type','合成新類型',20,true,now()),
       ('preserved_job_type','org_chengguang','SYN-NEW-TYPE','Synthetic new type','合成新類型',20,true,now());
      UPDATE "FirmJobType" SET active=false WHERE ("organizationId"='org_horizon' AND key='RETAIL_SHOWROOM') OR id='type_chengguang_print';
      INSERT INTO "FirmJobTypeRelation" (id,"organizationId","fromTypeId","toTypeId")
       SELECT 'used_type_relation','org_horizon',id,'used_job_type' FROM "FirmJobType" WHERE "organizationId"='org_horizon' AND key='RETAIL_FLAGSHIP';
      UPDATE "Organization" SET "areaDisplayUnit"='ping' WHERE id='org_chengguang';
      INSERT INTO "Project" (id,"organizationId","businessKey","clientId","nameEn","nameZhTw","comparisonClass",subtype,status,stage,"locationCity","areaQuantity","areaUnit","updatedAt")
       VALUES ('used_project','org_horizon','SYN-RELOAD-JOB','client_horizon_01','Synthetic new job','合成新專案','COMMERCIAL_INTERIOR_FIT_OUT','RETAIL_FLAGSHIP','ACTIVE','QUOTE_REVIEW','臺北市',100,'m2',now());
    `);
    await verifySql();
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
    // Print lines deliberately have no category. They survive the Horizon reset,
    // so every later fixture must tolerate their nullable keys on reload.
    await db.sql.query(`
      INSERT INTO "Quote" (id,"organizationId","businessKey","projectId")
       VALUES ('preserved_print_quote','org_chengguang','SYN-RELOAD-QUOTE','prj_chengguang_1');
      INSERT INTO "QuoteVersion" (id,"organizationId","quoteId","versionNumber",status,"authorityState","amountBeforeTax","taxAmount","totalAmount","documentFormatVersion")
       VALUES ('preserved_print_version','org_chengguang','preserved_print_quote',1,'DRAFT','HUMAN_REVIEWED',200,10,210,2);
      INSERT INTO "QuoteSection" (id,"organizationId","quoteVersionId",position,title,"categoryId")
       VALUES ('preserved_print_section','org_chengguang','preserved_print_version',1,'Synthetic print items',NULL);
      INSERT INTO "QuoteItem" (id,"organizationId","quoteVersionId","sectionId","lineNumber","categoryId",description,"descriptionEn","descriptionZhTw",quantity,unit,"unitPrice",amount,"authorityState")
       VALUES ('preserved_print_line_1','org_chengguang','preserved_print_version','preserved_print_section',1,NULL,'Synthetic poster','Synthetic poster','合成海報',1,'張',100,100,'HUMAN_REVIEWED'),
              ('preserved_print_line_2','org_chengguang','preserved_print_version','preserved_print_section',2,NULL,'Synthetic card','Synthetic card','合成卡片',1,'張',100,100,'HUMAN_REVIEWED');
      INSERT INTO "EvidenceReference" (id,"organizationId","subjectType","subjectId","claimKey",locator,"supportedValue","authorityState","observationType")
       SELECT 'evidence_'||id,'org_chengguang','QUOTE_ITEM',id,'quote-draft:line','{}','{"amount":100,"currency":"TWD"}','HUMAN_REVIEWED','QUOTED_PRICE' FROM "QuoteItem" WHERE "quoteVersionId"='preserved_print_version';
    `);
    const printLines = async () =>
      (
        await db.sql.query(
          `SELECT id,"categoryId",amount FROM "QuoteItem" WHERE "quoteVersionId"='preserved_print_version' ORDER BY "lineNumber"`,
        )
      ).rows;
    const preservedPrintLines = await printLines();
    expect(preservedPrintLines).toHaveLength(2);
    expect(preservedPrintLines.every((line) => line.categoryId === null)).toBe(true);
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
    expect(await printLines()).toEqual(preservedPrintLines);
    expect(
      (await db.sql.query(`SELECT id FROM "Project" WHERE id='preserved_print_order'`)).rows,
    ).toHaveLength(1);
    expect(
      (
        await db.sql.query(
          `SELECT id FROM "ArtworkVersion" WHERE id IN ('preserved_artwork_v3','preserved_artwork_order3')`,
        )
      ).rows,
    ).toHaveLength(2);
    expect(
      (await db.sql.query(`SELECT approved FROM "ArtworkVersion" WHERE id='artwork_chengguang_v2'`))
        .rows[0].approved,
    ).toBe(false);
    expect(
      (await db.sql.query(`SELECT active FROM "FirmJobType" WHERE id='type_chengguang_print'`))
        .rows[0].active,
    ).toBe(false);
    expect(
      (await db.sql.query(`SELECT active FROM "FirmJobType" WHERE id='preserved_job_type'`)).rows[0]
        .active,
    ).toBe(true);
    expect(
      (await db.sql.query(`SELECT "areaDisplayUnit" FROM "Organization" WHERE id='org_chengguang'`))
        .rows[0].areaDisplayUnit,
    ).toBe("ping");
    // Counterexamples on non-fixture rows: scoping the fixture checks must not
    // turn off the all-row design-field, category or financial integrity gates.
    const assertRejected = async (file: string, mutate: string, message: string) => {
      await db.sql.query("BEGIN");
      try {
        await db.sql.query(mutate);
        await expect(db.sql.query(readFileSync(`prisma/fixtures/${file}`, "utf8"))).rejects.toThrow(
          message,
        );
      } finally {
        await db.sql.query("ROLLBACK");
      }
    };
    await assertRejected(
      "verify-trade-templates.sql",
      `UPDATE "Project" SET "locationCity"='臺北市' WHERE id='preserved_print_order'`,
      "print order design fields",
    );
    await assertRejected(
      "verify-trade-templates.sql",
      `INSERT INTO "FirmWorkCategory" (id,"organizationId",key,"nameEn","nameZhTw","sortOrder","updatedAt") VALUES ('invented_print_category','org_chengguang','INVENTED','Synthetic','合成',999,now())`,
      "print pricing categories invented",
    );
    await assertRejected(
      "verify-print-artwork.sql",
      `DELETE FROM "ArtworkVersion" WHERE id='artwork_chengguang_v1'`,
      "ARTWORK_SEED_VERSIONS",
    );
    await db.sql.query(
      `UPDATE "QuoteVersion" SET "discountAmount"=10,"amountBeforeTax"=190,"taxAmount"=9.5,"totalAmount"=199.5 WHERE id='preserved_print_version'`,
    );
    await db.sql.query(readFileSync("prisma/fixtures/verify-horizon.sql", "utf8"));
    await assertRejected(
      "verify-horizon.sql",
      `UPDATE "QuoteVersion" SET "amountBeforeTax"=180,"taxAmount"=9,"totalAmount"=189 WHERE id='preserved_print_version'`,
      "Quote line reconciliation failures",
    );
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
