import { it, expect, vi } from "vitest";
import { Client } from "pg";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { resetWorkerDatabase, disconnectWorkerPrisma } from "../database/worker";
import { LibpqCompanyProvisioning } from "../../scripts/production/company-database";
import { createCompany } from "@/modules/organizations/application/create-company";
import { companyStarter } from "@/modules/organizations/domain/company-input";
import { localTlsDatabase } from "./tls-proxy";
import { PrismaRealIdentity } from "@/repositories/prisma/prisma-real-identity";
import { getPrismaClient } from "../database/owner-prisma";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { PrismaFirmListsRepository } from "@/repositories/prisma/prisma-firm-lists-repository";
import { CreateProject } from "@/modules/projects/application/create-project";
import { PrismaProjectWriteRepository } from "@/repositories/prisma/prisma-project-write-repository";
import { SaveQuoteDraft } from "@/modules/quote-draft/application/save-quote-draft";
import { SignedDraftPreparationCodec } from "@/modules/quote-draft/application/preparation-codec";
import { PrismaQuoteDraftRepository } from "@/repositories/prisma/prisma-quote-draft-repository";
import { PrismaPeople } from "@/repositories/prisma/prisma-people";
vi.mock("server-only", () => ({}));
const test = process.env.DATABASE_URL ? it : it.skip;
test("real libpq operator creates exact starter lists atomically, refuses unsafe targets and claims only verified invitations", async () => {
  await resetWorkerDatabase(true);
  const url = process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!;
  const admin = new Client({ connectionString: url });
  await admin.connect();
  const folder = mkdtempSync(join(tmpdir(), "sb105-company-"));
  let tls: Awaited<ReturnType<typeof localTlsDatabase>> | undefined;
  const password = randomBytes(24).toString("hex");
  const ownerEmail = "synthetic-owner@example.invalid";
  const company = {
    nameEn: "Synthetic empty company",
    nameZhTw: "合成空白公司",
    businessKey: "new-industrial",
    templateKey: "industrial-print",
    ownerName: "Synthetic owner",
    ownerEmail,
  };
  const logs = vi.spyOn(console, "log").mockImplementation(() => {}),
    errors = vi.spyOn(console, "error").mockImplementation(() => {}),
    network = vi.spyOn(globalThis, "fetch");
  try {
    await admin.query("SELECT pg_advisory_lock(100100)");
    for (const migration of readdirSync("prisma/migrations")
      .filter((n) => n !== "migration_lock.toml")
      .sort())
      await admin.query(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
    await admin.query(
      `CREATE ROLE stridebrain_operator LOGIN NOSUPERUSER BYPASSRLS CREATEROLE PASSWORD '${password}'; GRANT ALL ON ALL TABLES IN SCHEMA public TO stridebrain_operator; GRANT USAGE ON SCHEMA public TO stridebrain_operator; CREATE SCHEMA stridebrain_production AUTHORIZATION stridebrain_operator`,
    );
    // Remove the migration's synthetic catalogue organizations: this is an empty local private DB.
    expect((await admin.query('SELECT count(*) FROM "Organization"')).rows[0].count).toBe("0");
    for (const name of ["server", "wrong"])
      execFileSync(
        "openssl",
        [
          "req",
          "-x509",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-keyout",
          join(folder, `${name}.key`),
          "-out",
          join(folder, `${name}.pem`),
          "-days",
          "1",
          "-subj",
          "/CN=synthetic-local",
          "-addext",
          "subjectAltName=IP:127.0.0.1",
        ],
        { stdio: "ignore" },
      );
    tls = await localTlsDatabase(url, join(folder, "server.key"), join(folder, "server.pem"));
    const database = new URL(url).pathname.slice(1),
      service = join(folder, "service"),
      pass = join(folder, "pass");
    const conf = (ca = "server", host = "127.0.0.1") =>
      `[synthetic]\nhost=${host}\nport=${tls!.port}\ndbname=${database}\nuser=stridebrain_operator\nsslmode=verify-full\nsslrootcert=${join(folder, ca + ".pem")}\n`;
    writeFileSync(service, conf(), { mode: 0o600 });
    writeFileSync(
      pass,
      `127.0.0.1:${tls.port}:${database}:stridebrain_operator:${password}\nlocalhost:${tls.port}:${database}:stridebrain_operator:${password}\n`,
      { mode: 0o600 },
    );
    const env = {
      STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE",
      PGSERVICE: "synthetic",
      PGSERVICEFILE: service,
      PGPASSFILE: pass,
      PATH: process.env.PATH,
    };
    const adapter = new LibpqCompanyProvisioning(env);
    for (const key of ["industrial-print", "print-shop", "interior-design"]) {
      const input = { ...company, businessKey: `new-${key}`, templateKey: key };
      expect(await createCompany(adapter, input)).toEqual({
        kind: "CREATED",
        businessKey: input.businessKey,
      });
      const org = (
        await admin.query('SELECT * FROM "Organization" WHERE "businessKey"=$1', [
          input.businessKey,
        ])
      ).rows[0];
      expect(org.dataClassification).toBe("TENANT_PRIVATE");
      expect(org.assistantEnabled).toBe(false);
      expect(org.tradeTemplate).toEqual(companyStarter(key)!.template);
      const lists = companyStarter(key)!.lists;
      for (const [table, expected] of [
        ["FirmJobType", lists.jobTypes],
        ["FirmQuoteUnit", lists.quoteUnits],
        ["FirmClientType", lists.clientTypes],
      ] as const) {
        const actual = (
          await admin.query(
            `SELECT key,"nameEn","nameZhTw","sortOrder",active FROM "${table}" WHERE "organizationId"=$1 ORDER BY "sortOrder"`,
            [org.id],
          )
        ).rows;
        expect(actual).toEqual(expected);
      }
      const categories = (
        await admin.query(
          'SELECT c.key,c."nameEn",c."nameZhTw",c."sortOrder",c.active,c."scopeSelectable",c.aliases,p.key AS "pricedUnderKey" FROM "FirmWorkCategory" c LEFT JOIN "FirmWorkCategory" p ON p.id=c."pricedUnderId" WHERE c."organizationId"=$1 ORDER BY c."sortOrder"',
          [org.id],
        )
      ).rows;
      expect(categories).toEqual(lists.workCategories);
      const relations = (
        await admin.query(
          'SELECT a.key AS a,b.key AS b FROM "FirmJobTypeRelation" r JOIN "FirmJobType" a ON a.id=r."fromTypeId" JOIN "FirmJobType" b ON b.id=r."toTypeId" WHERE r."organizationId"=$1',
          [org.id],
        )
      ).rows.map((r) => [r.a, r.b]);
      expect(relations.sort()).toEqual([...lists.jobTypeRelations].sort());
      const members = (
        await admin.query(
          'SELECT m.role,m."invitationStatus",m."invitationEmailStatus",p.email FROM "Membership" m JOIN "Person" p ON p.id=m."personId" WHERE m."organizationId"=$1',
          [org.id],
        )
      ).rows;
      expect(members).toEqual([
        {
          role: "ORGANIZATION_ADMIN",
          invitationStatus: "INVITED",
          invitationEmailStatus: "NOT_SENT",
          email: ownerEmail,
        },
      ]);
      for (const table of [
        "Client",
        "Project",
        "Quote",
        "QuoteVersion",
        "QuoteItem",
        "SupplierOffer",
        "ArtworkVersion",
        "IdentityLink",
        "AuthUser",
      ]) {
        expect((await admin.query(`SELECT count(*) FROM "${table}"`)).rows[0].count).toBe("0");
      }
    }
    // Real lock timeout and connection failure also return fixed, non-sensitive reasons.
    await admin.query('BEGIN; LOCK TABLE "Organization" IN ACCESS EXCLUSIVE MODE');
    try {
      expect(await createCompany(adapter, company)).toEqual({
        kind: "REFUSED",
        reason: "REFUSED_TIMEOUT",
      });
    } finally {
      await admin.query("ROLLBACK");
    }
    writeFileSync(service, conf().replace(`port=${tls.port}`, "port=1"));
    expect(await createCompany(adapter, company)).toEqual({
      kind: "REFUSED",
      reason: "REFUSED_CONNECTION",
    });
    writeFileSync(service, conf());
    const before = (await admin.query('SELECT count(*) FROM "Organization"')).rows[0].count;
    await admin.query("ALTER ROLE stridebrain_operator NOBYPASSRLS");
    expect(await createCompany(adapter, company)).toEqual({
      kind: "REFUSED",
      reason: "REFUSED_TARGET",
    });
    await admin.query("ALTER ROLE stridebrain_operator BYPASSRLS");
    await admin.query(
      `INSERT INTO "Organization" (id,"businessKey","nameEn","nameZhTw","updatedAt") VALUES ('synthetic-refusal','synthetic-refusal','Synthetic','合成',now())`,
    );
    expect(await createCompany(adapter, company)).toEqual({
      kind: "REFUSED",
      reason: "REFUSED_TARGET",
    });
    await admin.query(`DELETE FROM "Organization" WHERE id='synthetic-refusal'`);

    expect(
      await createCompany(adapter, { ...company, businessKey: "new-industrial-print" }),
    ).toEqual({ kind: "REFUSED", reason: "REFUSED_BUSINESS_KEY_TAKEN" });
    expect(
      (
        await createCompany(
          new LibpqCompanyProvisioning({ ...env, STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC" }),
          company,
        )
      ).kind,
    ).toBe("REFUSED");
    await admin.query("DROP SCHEMA stridebrain_production");
    expect((await createCompany(adapter, company)).kind).toBe("REFUSED");
    await admin.query("CREATE SCHEMA stridebrain_production AUTHORIZATION stridebrain_operator");
    for (const [ca, host] of [
      ["wrong", "127.0.0.1"],
      ["server", "localhost"],
    ]) {
      writeFileSync(service, conf(ca, host));
      expect((await createCompany(adapter, company)).kind).toBe("REFUSED");
    }
    writeFileSync(service, conf());
    await admin.query(
      `CREATE FUNCTION reject_company_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic audit rejection'; END $$; CREATE TRIGGER reject_company_audit BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION reject_company_audit()`,
    );
    expect((await createCompany(adapter, company)).kind).toBe("REFUSED");
    expect((await admin.query('SELECT count(*) FROM "Organization"')).rows[0].count).toBe(before);
    await admin.query(
      'DROP TRIGGER reject_company_audit ON "AuditEvent"; DROP FUNCTION reject_company_audit()',
    );
    const audit = (await admin.query('SELECT payload,"createdAt" FROM "AuditEvent"')).rows;
    expect(audit).toHaveLength(3);
    expect(JSON.stringify(audit)).not.toContain(ownerEmail);
    expect(audit.every((a) => a.payload.operator === "stridebrain_operator" && a.createdAt)).toBe(
      true,
    );
    // Use the existing first-sign-in claim implementation, not a provisioning-specific shortcut.
    const identity = new PrismaRealIdentity(getPrismaClient(), "TENANT_PRIVATE");
    expect(await identity.eligible(ownerEmail)).toBe(true);
    expect(await identity.eligible("not-invited@example.invalid")).toBe(false);
    await admin.query(
      'INSERT INTO "AuthUser" (id,name,email,"emailVerified","createdAt","updatedAt") VALUES ($1,$2,$3,false,now(),now())',
      ["synthetic-auth", "Synthetic owner", ownerEmail],
    );
    await identity.acceptInvitations("synthetic-auth");
    expect((await admin.query('SELECT count(*) FROM "IdentityLink"')).rows[0].count).toBe("0");
    await admin.query('UPDATE "AuthUser" SET "emailVerified"=true WHERE id=$1', ["synthetic-auth"]);
    await identity.acceptInvitations("synthetic-auth");
    expect(
      (
        await admin.query(
          "SELECT count(*) FROM \"Membership\" WHERE \"invitationStatus\"='JOINED' AND role='ORGANIZATION_ADMIN'",
        )
      ).rows[0].count,
    ).toBe("3");
    expect(
      JSON.stringify((await admin.query('SELECT payload FROM "AuditEvent"')).rows),
    ).not.toContain(ownerEmail);
    const member = (
      await admin.query(
        'SELECT m.* FROM "Membership" m JOIN "Organization" o ON o.id=m."organizationId" WHERE o."businessKey"=$1',
        ["new-industrial-print"],
      )
    ).rows[0];
    const context: RuntimeContext = {
      requestId: randomUUID(),
      userId: member.personId,
      membershipId: member.id,
      organizationId: member.organizationId,
      role: "ORGANIZATION_ADMIN",
      capabilities: roleBundle("ORGANIZATION_ADMIN"),
      locale: "zh-TW",
      dataMode: "TENANT_PRIVATE",
    };
    const firm = getFirmPrismaClient(context);
    context.firmLists = (await new PrismaFirmListsRepository(firm).read(context)) ?? undefined;
    expect(
      await new CreateProject(new PrismaProjectWriteRepository(firm)).execute(context, {
        businessKey: "SYNTHETIC-FIRST-JOB",
        currency: "TWD",
        clientMode: "new",
        clientBusinessKey: "SYNTHETIC-CLIENT",
        clientName: "Synthetic client",
        clientType: "BUSINESS",
        idempotencyKey: randomUUID(),
        templateValues: { item: "Synthetic plates", quantity: "5", deliveryDate: "2027-01-10" },
      }),
    ).toEqual({ kind: "CREATED", businessKey: "SYNTHETIC-FIRST-JOB" });
    expect(
      (
        await new SaveQuoteDraft(
          new PrismaQuoteDraftRepository(firm),
          new SignedDraftPreparationCodec("synthetic-company-create-signing-secret-only"),
        ).execute(context, {
          projectKey: "SYNTHETIC-FIRST-JOB",
          baseVersionId: null,
          idempotencyKey: randomUUID(),
          preparationToken: null,
          sections: [
            {
              title: "Plates",
              categoryId: null,
              lines: [
                {
                  kind: "ITEM",
                  description: "Plates",
                  quantity: "5",
                  unit: "件",
                  unitPrice: "2",
                  remark: "",
                },
              ],
            },
          ],
          discount: { amount: "0", label: "" },
        })
      ).kind,
    ).toBe("SAVED");
    expect(
      (
        await new PrismaPeople(firm).change(context, {
          operation: "invite",
          name: "Synthetic colleague",
          email: "colleague@example.invalid",
          role: "VIEWER",
          assignments: [],
          idempotencyKey: randomUUID(),
        })
      ).kind,
    ).toBe("SUCCESS");
    const viewer = { ...context, role: "VIEWER" as const, capabilities: roleBundle("VIEWER") };
    expect(
      (
        await new PrismaPeople(firm).change(viewer, {
          operation: "invite",
          idempotencyKey: randomUUID(),
        })
      ).kind,
    ).toBe("DENIED");
    expect(await firm.organization.findMany({ where: { businessKey: "new-print-shop" } })).toEqual(
      [],
    );
    expect(JSON.stringify([logs.mock.calls, errors.mock.calls])).not.toContain(ownerEmail);
    expect(network).not.toHaveBeenCalled();
  } finally {
    logs.mockRestore();
    errors.mockRestore();
    network.mockRestore();
    await disconnectWorkerPrisma();
    await tls?.close();
    await admin
      .query("DROP OWNED BY stridebrain_operator; DROP ROLE IF EXISTS stridebrain_operator")
      .catch(() => {});
    await admin.query("SELECT pg_advisory_unlock(100100)");
    await admin.end();
    rmSync(folder, { recursive: true, force: true });
  }
}, 60000);
