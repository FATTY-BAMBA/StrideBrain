import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { PrismaArtworkRepository } from "@/repositories/prisma/prisma-artwork-repository";
import { ArtworkService } from "@/modules/artwork/application/artwork-service";
import { PrismaProjectWriteRepository } from "@/repositories/prisma/prisma-project-write-repository";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ProjectFields } from "@/components/trade-templates/project-fields";
import { ProductionTicket } from "@/components/artwork/production-ticket";
import {
  artworkApproval,
  visibleTemplateValues,
  type TradeTemplate,
} from "@/modules/trade-templates/domain/template";
import starters from "@/modules/trade-templates/domain/starters.json";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { decisionsFromSources } from "@/modules/home-desk/application/decision-sources";
import { decisionPresentation } from "@/modules/home-desk/presentation";
vi.mock("server-only", () => ({}));
vi.mock("@/app/[locale]/projects/[projectKey]/artwork/actions", () => ({ artworkAction: vi.fn() }));
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("synthetic artwork transaction and disclosure", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  beforeAll(async () => {
    db = await assistantDatabase();
  });
  afterAll(async () => {
    await db?.close();
  });
  const storage = {
    upload: vi.fn(async (path: string) => ({
      url: "https://storage.example.invalid/upload",
      token: "synthetic",
      bucket: "artwork",
      tusEndpoint: "https://storage.example.invalid/tus",
      path,
    })),
    info: vi.fn(async () => ({ size: 100 }) as { size: number } | null),
    download: vi.fn(async () => "https://storage.example.invalid/download"),
    remove: vi.fn(async () => {}),
  };
  async function actor(id = "membership_chengguang_owner") {
    const c = await db.actor(id);
    const service = new ArtworkService(
      new PrismaArtworkRepository(getFirmPrismaClient(c)),
      () => storage,
      50 * 1048576,
    );
    return {
      c,
      service,
      run: (key: string, command: Record<string, unknown>) =>
        service.execute({ ...c, requestId: randomUUID() }, key, {
          idempotencyKey: randomUUID(),
          ...command,
        }),
    };
  }
  it("records only verified uploads, replays, versions sequentially and preserves the approved version", async () => {
    const a = await actor(),
      key = "CG-ORDER-003";
    const prepareKey = randomUUID();
    const grant = await a.run(key, {
      idempotencyKey: prepareKey,
      operation: "prepare",
      fileName: "山嵐咖啡海報 v2.PDF",
      mimeType: "application/pdf",
      sizeBytes: 100,
    });
    expect(grant.kind).toBe("UPLOAD");
    expect(
      await a.run("CG-ORDER-001", {
        operation: "prepare",
        idempotencyKey: prepareKey,
        fileName: "山嵐咖啡海報 v2.PDF",
        mimeType: "application/pdf",
        sizeBytes: 100,
      }),
    ).toEqual({ kind: "CONFLICT" });
    if (grant.kind !== "UPLOAD") throw Error();
    expect(grant.path).toMatch(/^[A-Za-z0-9/_.-]+$/);
    expect(grant.path).toBe(
      `org/${a.c.organizationId}/orders/prj_chengguang_3/${grant.versionId}/file.PDF`,
    );
    storage.info.mockResolvedValueOnce(null);
    expect(await a.run(key, { operation: "complete", versionId: grant.versionId })).toEqual({
      kind: "INCOMPLETE",
    });
    expect((await a.service.read(a.c, key))!.versions).toHaveLength(0);
    storage.info.mockResolvedValueOnce({ size: 99 });
    expect(await a.run(key, { operation: "complete", versionId: grant.versionId })).toEqual({
      kind: "INCOMPLETE",
    });
    const command = {
      operation: "complete",
      versionId: grant.versionId,
      idempotencyKey: randomUUID(),
    };
    expect((await a.run(key, command)).kind).toBe("SAVED");
    expect((await a.run(key, command)).kind).toBe("SAVED");
    expect((await a.service.read(a.c, key))!.versions[0]!.fileName).toBe("山嵐咖啡海報 v2.PDF");
    expect((await a.run(key, { operation: "download", versionId: grant.versionId })).kind).toBe(
      "DOWNLOAD",
    );
    expect(storage.download).toHaveBeenLastCalledWith(grant.path, "山嵐咖啡海報 v2.PDF");
    expect((await a.run(key, { operation: "approve", versionId: grant.versionId })).kind).toBe(
      "SAVED",
    );
    const link = await a.run(key, {
      operation: "link",
      fileName: "Synthetic link",
      externalUrl: "https://example.invalid/artwork",
    });
    expect(link.kind).toBe("SAVED");
    const view = (await a.service.read(a.c, key))!;
    expect(view.versions.map((v) => v.versionNumber)).toEqual([2, 1]);
    expect(view.versions.find((v) => v.approved)?.id).toBe(grant.versionId);
    if (link.kind !== "SAVED") throw Error();
    expect((await a.run(key, { operation: "approve", versionId: link.versionId })).kind).toBe(
      "SAVED",
    );
    expect((await a.service.read(a.c, key))!.versions.filter((v) => v.approved)).toHaveLength(1);
    const approvals = await db.sql.query(
      'SELECT payload FROM "AuditEvent" WHERE "eventType"=\'ARTWORK_APPROVE\' ORDER BY "createdAt" DESC',
    );
    expect(approvals.rows[0].payload.previousApprovedVersionId).toBe(grant.versionId);
    await expect(
      db.sql.query('UPDATE "ArtworkVersion" SET "fileName"=\'changed\' WHERE id=$1', [
        grant.versionId,
      ]),
    ).rejects.toThrow("ARTWORK_VERSION_IMMUTABLE");
  });
  it("owner cannot remove approved bytes; unapproval in production leaves stage and immediately warns", async () => {
    const a = await actor(),
      key = "CG-ORDER-001",
      id = "artwork_chengguang_v2";
    expect(await a.run(key, { operation: "remove", versionId: id })).toEqual({ kind: "APPROVED" });
    await db.sql.query("UPDATE \"Project\" SET stage='CONSTRUCTION' WHERE id='prj_chengguang_1'");
    expect(
      (
        await a.run(key, {
          operation: "unapprove",
          versionId: id,
          reason: "Synthetic approval withdrawn",
        })
      ).kind,
    ).toBe("SAVED");
    const view = (await a.service.read(a.c, key))!;
    expect(view.stage).toBe("CONSTRUCTION");
    await db.sql
      .query(`UPDATE "Client" SET phone='02-0000-0000',email='ticket-contact@example.invalid',address='Synthetic billing address' WHERE id=(SELECT "clientId" FROM "Project" WHERE id='prj_chengguang_1');
      INSERT INTO "Quote" (id,"organizationId","businessKey","projectId") VALUES ('ticket_privacy_quote','org_chengguang','SYN-PRIVACY','prj_chengguang_1');
      INSERT INTO "QuoteVersion" (id,"organizationId","quoteId","versionNumber",status,"authorityState","amountBeforeTax","taxAmount","totalAmount") VALUES ('ticket_privacy_version','org_chengguang','ticket_privacy_quote',1,'DRAFT','OBSERVED',98765432,4938271.60,103703703.60);`);
    const privateSafeView = (await a.service.read(a.c, key))!;
    const html = renderToStaticMarkup(
      createElement(ProductionTicket, { view: privateSafeView, locale: "zh-TW" }),
    );
    for (const secret of [
      "98765432",
      "98,765,432",
      "103703703.60",
      "ticket-contact@example.invalid",
      "Synthetic billing address",
      "02-0000-0000",
    ]) {
      expect(html).not.toContain(secret);
      expect(JSON.stringify(privateSafeView)).not.toContain(secret);
    }
    expect(html).toContain("不可開印");
    expect(html).not.toContain("02-0000-0000");
    expect(html).not.toContain("owner@chengguang.example.invalid");
    expect(html).not.toContain("NT$");
    expect((await a.run(key, { operation: "remove", versionId: id })).kind).toBe("SAVED");
    expect(
      (await a.service.read(a.c, key))!.versions.find((v) => v.id === id)?.removedAt,
    ).toBeTruthy();
    const audit = await db.sql.query(
      'SELECT payload FROM "AuditEvent" WHERE "eventType"=\'ARTWORK_UNAPPROVE\'',
    );
    expect(JSON.stringify(audit.rows)).toContain("Synthetic approval withdrawn");
    const home = new PrismaHomeDeskRepository(getFirmPrismaClient(a.c));
    const records = await home.listReadableProjects(a.c);
    const sources = await home.listDecisionSources(
      a.c,
      records.map((r) => r.id),
      new Date(),
    );
    const decision = decisionsFromSources(a.c, records, sources, new Date()).find(
      (d) => d.kind === "ARTWORK" && d.project.businessKey === key,
    )!;
    expect(decisionPresentation(decision, "zh-TW", [], a.c.firmLists).label).toBe("確認印刷檔案");
  });
  it("stage entry without approval is refused with template words; a link approval unlocks it", async () => {
    const a = await actor(),
      repo = new PrismaProjectWriteRepository(getFirmPrismaClient(a.c));
    await db.sql.query("UPDATE \"Project\" SET stage='QUOTE_REVIEW' WHERE id='prj_chengguang_2'");
    const input = {
      businessKey: "CG-ORDER-002",
      stage: "CONSTRUCTION" as const,
      expectedStage: "QUOTE_REVIEW" as const,
      idempotencyKey: randomUUID(),
    };
    expect(await repo.updateStageWithAudit({ ...a.c, locale: "zh-TW" }, input)).toEqual({
      kind: "ARTWORK_REQUIRED",
      message: "不可開印",
    });
    await a.run(input.businessKey, { operation: "approve", versionId: "artwork_chengguang_link" });
    expect(await repo.updateStageWithAudit(a.c, input)).toEqual({ kind: "UPDATED" });
    const html = renderToStaticMarkup(
      createElement(ProductionTicket, {
        view: (await a.service.read(a.c, input.businessKey))!,
        locale: "zh-TW",
      }),
    );
    expect(html).toContain("外部連結：內容可能被修改");
  });
  it("finance, viewer and unassigned manager cannot create upload URLs, links or records; foreign files are hidden", async () => {
    await db.sql.query(
      `INSERT INTO "Person" (id,"organizationId","businessKey","nameEn","nameZhTw","updatedAt") VALUES ('cg_finance_person','org_chengguang','cg-finance','Synthetic Finance','合成財務',now()),('cg_viewer_person','org_chengguang','cg-viewer','Synthetic Viewer','合成檢視者',now()); INSERT INTO "Membership" (id,"organizationId","personId",role,"updatedAt") VALUES ('cg_finance','org_chengguang','cg_finance_person','FINANCIAL_REVIEWER',now()),('cg_viewer','org_chengguang','cg_viewer_person','VIEWER',now()); INSERT INTO "ProjectAssignment" (id,"organizationId","projectId","membershipId","canReadActuals","canCreateAction") VALUES ('cg_finance_assignment','org_chengguang','prj_chengguang_1','cg_finance',false,false),('cg_viewer_assignment','org_chengguang','prj_chengguang_1','cg_viewer',false,false)`,
    );
    await db.sql.query(
      'DELETE FROM "ProjectAssignment" WHERE "membershipId"=\'membership_chengguang_staff\' AND "projectId"=\'prj_chengguang_1\'',
    );
    for (const role of ["cg_finance", "cg_viewer", "membership_chengguang_staff"]) {
      const a = await actor(role);
      for (const input of [
        { operation: "prepare", fileName: "x.pdf", sizeBytes: 100 },
        { operation: "link", fileName: "x", externalUrl: "https://example.invalid" },
        { operation: "complete", versionId: "artwork_chengguang_v1" },
      ])
        expect(await a.run("CG-ORDER-001", input)).toEqual({ kind: "UNAVAILABLE" });
    }
    const viewer = await actor("cg_viewer");
    expect(
      (
        await viewer.run("CG-ORDER-001", {
          operation: "download",
          versionId: "artwork_chengguang_v1",
        })
      ).kind,
    ).toBe("DOWNLOAD");
    const foreign = await actor("membership_horizon_admin");
    const before = storage.upload.mock.calls.length;
    expect(
      await foreign.run("CG-ORDER-001", {
        operation: "prepare",
        fileName: "x.pdf",
        sizeBytes: 100,
      }),
    ).toEqual({ kind: "UNAVAILABLE" });
    expect(
      await foreign.run("CG-ORDER-001", {
        operation: "download",
        versionId: "artwork_chengguang_v1",
      }),
    ).toEqual({ kind: "UNAVAILABLE" });
    expect(storage.upload.mock.calls.length).toBe(before);
  });
  it("assigned manager can upload, record and approve but cannot remove bytes", async () => {
    await db.sql.query(
      `INSERT INTO "ProjectAssignment" (id,"organizationId","projectId","membershipId","canReadActuals","canCreateAction") VALUES ('artwork_pm_assignment','org_chengguang','prj_chengguang_1','membership_chengguang_staff',false,false)`,
    );
    const a = await actor("membership_chengguang_staff");
    const result = await a.run("CG-ORDER-001", {
      operation: "prepare",
      fileName: "sample.ai",
      sizeBytes: 100,
    });
    expect(result.kind).toBe("UPLOAD");
    if (result.kind !== "UPLOAD") throw Error();
    expect(
      (await a.run("CG-ORDER-001", { operation: "complete", versionId: result.versionId })).kind,
    ).toBe("SAVED");
    expect(
      (await a.run("CG-ORDER-001", { operation: "approve", versionId: result.versionId })).kind,
    ).toBe("SAVED");
    expect(
      (await a.run("CG-ORDER-001", { operation: "remove", versionId: result.versionId })).kind,
    ).toBe("UNAVAILABLE");
  });
  it("industrial starter uses ordered fields and production words on form, list and ticket", async () => {
    const template = starters[2] as TradeTemplate;
    expect(template.key).toBe("industrial-print");
    expect(template.fields.filter((f) => !f.assistant).map((f) => f.key)).toEqual([
      "deliveryMethod",
      "paymentStatus",
      "invoiceStatus",
      "notes",
    ]);
    // A newly created firm uses the third starter; no third seed firm is shipped.
    await db.sql.query(
      `
      INSERT INTO "Organization" SELECT (jsonb_populate_record(NULL::"Organization",to_jsonb(o)||jsonb_build_object('id','org_industrial_test','businessKey','industrial-test','tradeTemplate',$1::jsonb))).* FROM "Organization" o WHERE id='org_chengguang';
    `,
      [JSON.stringify(template)],
    );
    await db.sql.query(`
      INSERT INTO "Person" (id,"organizationId","businessKey","nameEn","nameZhTw","updatedAt") VALUES ('industrial_person','org_industrial_test','owner','Synthetic Owner','合成負責人',now());
      INSERT INTO "Membership" (id,"organizationId","personId",role,"updatedAt") VALUES ('industrial_owner','org_industrial_test','industrial_person','ORGANIZATION_ADMIN',now());
      INSERT INTO "Client" SELECT (jsonb_populate_record(NULL::"Client",to_jsonb(c)||jsonb_build_object('id','industrial_client','organizationId','org_industrial_test','businessKey','industrial-client'))).* FROM "Client" c WHERE id=(SELECT "clientId" FROM "Project" WHERE id='prj_chengguang_1');
      INSERT INTO "Project" SELECT (jsonb_populate_record(NULL::"Project",to_jsonb(p)||jsonb_build_object('id','industrial_job','organizationId','org_industrial_test','clientId','industrial_client','businessKey','IND-001','stage','CONSTRUCTION'))).* FROM "Project" p WHERE id='prj_chengguang_1';
    `);
    const a = await actor("industrial_owner");
    const view = (await a.service.read(a.c, "IND-001"))!;
    const form = renderToStaticMarkup(
      createElement(ProjectFields, {
        locale: "zh-TW",
        projectKey: "IND-001",
        template: view.template,
        values: view.values,
      }),
    );
    expect(form).toContain("承印物材質");
    expect(form).toContain("印刷方式");
    expect(form).toContain("收貨數量");
    expect(template.stages.map((s) => s.labelZhTw)).toEqual([
      "詢價",
      "報價",
      "打樣確認",
      "生產中",
      "已交貨",
    ]);
    expect(artworkApproval(view.template)?.blockedZhTw).toBe("不可量產");
    expect(
      visibleTemplateValues(
        template,
        { item: "Synthetic acrylic", quantity: "12", deliveryDate: "2026-12-20" },
        "zh-TW",
      ).map((f) => f.label),
    ).toEqual(["品項", "數量", "交貨日期"]);
    const list = await new PrismaHomeDeskRepository(getFirmPrismaClient(a.c)).listReadableProjects({
      ...a.c,
      locale: "zh-TW",
    });
    expect(list.find((r) => r.businessKey === "IND-001")?.stageLabel).toBe("生產中");
    expect(
      renderToStaticMarkup(createElement(ProductionTicket, { view, locale: "zh-TW" })),
    ).toContain("不可量產");
    expect(view.values).toMatchObject({ paymentStatus: "deposit", invoiceStatus: "issued" });
    for (const locale of ["en", "zh-TW"] as const)
      expect(renderToStaticMarkup(createElement(ProductionTicket, { view, locale }))).not.toMatch(
        /Payment|Invoice|Deposit received|Issued|收款狀態|發票|已收訂金|已開/,
      );
    const frozen = {
      ...template,
      fields: template.fields.map((f) =>
        f.key === "item" ? { ...f, labelZhTw: "已儲存品項標籤" } : f,
      ),
    };
    await db.sql.query(
      "UPDATE \"Project\" SET stage='COMPLETE',\"templateSnapshot\"=$1::jsonb WHERE id='industrial_job'",
      [JSON.stringify(frozen)],
    );
    const finished = (await a.service.read(a.c, "IND-001"))!;
    expect(
      renderToStaticMarkup(createElement(ProductionTicket, { view: finished, locale: "zh-TW" })),
    ).toContain("已儲存品項標籤");
  });
});
