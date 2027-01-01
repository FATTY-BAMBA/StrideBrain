import { decisionPresentation } from "@/modules/home-desk/presentation";
import { homeExamples } from "@/modules/home-desk/application/home-examples";
import { createProjectWorkspaceService } from "@/lib/server/project-workspace-services";
import { createPagedProjectListService } from "@/lib/server/project-list-services";
import { projectListQuery } from "@/modules/projects/domain/project-list-query";
import { createHomeDeskService } from "@/lib/server/home-desk-services";
import { createAssistantServices } from "@/lib/server/assistant-services";
import { SaveProjectFields } from "@/modules/trade-templates/application/save-project-fields";
import { PrismaProjectTemplateRepository } from "@/repositories/prisma/prisma-project-template-repository";
import { PrismaQuoteDraftRepository } from "@/repositories/prisma/prisma-quote-draft-repository";
import { PrismaQuoteIssueRepository } from "@/repositories/prisma/prisma-quote-issue-repository";
import { SignedDraftPreparationCodec } from "@/modules/quote-draft/application/preparation-codec";
import { SignedQuoteIssueCodec } from "@/modules/quote-issue/application/issue-codec";
import { SaveQuoteDraft } from "@/modules/quote-draft/application/save-quote-draft";
import { PrepareQuoteIssue, IssueQuote } from "@/modules/quote-issue/application/issue-services";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { PrismaProjectWriteRepository } from "@/repositories/prisma/prisma-project-write-repository";
import { PrismaTradeTemplateRepository } from "@/repositories/prisma/prisma-trade-template-repository";
import { CreateProject } from "@/modules/projects/application/create-project";
import { ManageTradeTemplate } from "@/modules/trade-templates/application/manage-template";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
vi.mock("server-only", () => ({}));
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("trade template tenant-bound writes", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  beforeAll(async () => {
    db = await assistantDatabase();
  });
  afterAll(async () => {
    await db?.close();
  });
  it("creates a print order with only the three template fields, starts in Inquiry, and replays", async () => {
    const context = await db.actor("membership_chengguang_owner");
    const input = {
      businessKey: `CG-${randomUUID()}`,
      currency: "TWD",
      clientMode: "existing",
      clientBusinessKey: "CG-CLIENT-01",
      idempotencyKey: randomUUID(),
      templateValues: { item: "Test cards", quantity: "500", deliveryDate: "2027-01-10" },
    };
    const service = new CreateProject(
      new PrismaProjectWriteRepository(getFirmPrismaClient(context)),
    );
    expect(await service.execute(context, input)).toEqual({
      kind: "CREATED",
      businessKey: input.businessKey,
    });
    expect(await service.execute(context, input)).toEqual({
      kind: "CREATED",
      businessKey: input.businessKey,
    });
    const rows = await getFirmPrismaClient(context).$queryRaw<
      Array<Record<string, unknown>>
    >`SELECT "nameEn",stage,subtype,"areaQuantity","areaUnit","locationCity","templateValues" FROM "Project" WHERE "organizationId"=${context.organizationId} AND "businessKey"=${input.businessKey}`;
    expect(rows[0]).toMatchObject({
      nameEn: "Test cards",
      stage: "DISCOVERY",
      subtype: "print-order",
      areaQuantity: null,
      areaUnit: null,
      locationCity: null,
      templateValues: input.templateValues,
    });
  });
  it("denies staff changes and rejects hiding or un-requiring Item on the server", async () => {
    const owner = await db.actor("membership_chengguang_owner"),
      staff = await db.actor("membership_chengguang_staff");
    const original = tradeTemplate(owner.firmLists);
    expect(
      await new ManageTradeTemplate(
        new PrismaTradeTemplateRepository(getFirmPrismaClient(staff)),
      ).execute(staff, original, randomUUID()),
    ).toEqual({ kind: "UNAVAILABLE" });
    for (const patch of [{ hidden: true }, { required: false }]) {
      const input = {
        ...original,
        fields: original.fields.map((f) => (f.key === "item" ? { ...f, ...patch } : f)),
      };
      expect(
        await new ManageTradeTemplate(
          new PrismaTradeTemplateRepository(getFirmPrismaClient(owner)),
        ).execute(owner, input, randomUUID()),
      ).toEqual({ kind: "INVALID" });
    }
  });
  it("keeps foreign template and values behind RLS", async () => {
    const context = await db.actor("membership_horizon_admin"),
      firm = getFirmPrismaClient(context);
    expect(
      await firm.$queryRaw`SELECT "tradeTemplate" FROM "Organization" WHERE id='org_chengguang'`,
    ).toEqual([]);
    expect(
      await firm.$queryRaw`SELECT "templateValues" FROM "Project" WHERE "organizationId"='org_chengguang'`,
    ).toEqual([]);
  });
  it("audits an owner rename, replays it once and freezes finished labels", async () => {
    const context = await db.actor("membership_chengguang_owner"),
      firm = getFirmPrismaClient(context),
      original = tradeTemplate(context.firmLists);
    const input = {
      ...original,
      fields: original.fields.map((f) => (f.key === "paper" ? { ...f, labelZhTw: "材質" } : f)),
    };
    const key = randomUUID(),
      service = new ManageTradeTemplate(new PrismaTradeTemplateRepository(firm));
    expect(await service.execute(context, input, key)).toEqual({ kind: "SAVED" });
    expect(await service.execute(context, input, key)).toEqual({ kind: "SAVED" });
    expect(
      await firm.auditEvent.count({
        where: {
          organizationId: context.organizationId,
          idempotencyKey: key,
          eventType: "TRADE_TEMPLATE_UPDATED",
        },
      }),
    ).toBe(1);
    const rows = await firm.$queryRaw<
      Array<{ templateSnapshot: { fields: Array<{ key: string; labelZhTw: string }> } }>
    >`SELECT "templateSnapshot" FROM "Project" WHERE "organizationId"=${context.organizationId} AND "businessKey"='CG-ORDER-007'`;
    expect(rows[0]?.templateSnapshot.fields.find((f) => f.key === "paper")?.labelZhTw).toBe("紙材");
  });
  it("refuses hiding area or making city optional, but lets an interior owner rename both", async () => {
    const c = await db.actor(),
      repo = new ManageTradeTemplate(new PrismaTradeTemplateRepository(getFirmPrismaClient(c))),
      template = tradeTemplate(c.firmLists);
    for (const [key, patch] of [
      ["areaQuantity", { hidden: true }],
      ["locationCity", { required: false }],
    ] as const)
      expect(
        await repo.execute(
          c,
          {
            ...template,
            fields: template.fields.map((f) => (f.key === key ? { ...f, ...patch } : f)),
          },
          randomUUID(),
        ),
      ).toEqual({ kind: "INVALID" });
    expect(
      await repo.execute(
        c,
        {
          ...template,
          fields: template.fields.map((f) =>
            ["areaQuantity", "locationCity"].includes(f.key)
              ? { ...f, labelEn: `Updated ${f.labelEn}` }
              : f,
          ),
        },
        randomUUID(),
      ),
    ).toEqual({ kind: "SAVED" });
  });
  it("renamed print fields and stages reach list, Home, job and assistant without area", async () => {
    let c = await db.actor("membership_chengguang_owner");
    const template = tradeTemplate(c.firmLists),
      repo = new ManageTradeTemplate(new PrismaTradeTemplateRepository(getFirmPrismaClient(c)));
    expect(
      await repo.execute(
        c,
        {
          ...template,
          stages: template.stages.map((s) =>
            s.key === "work" ? { ...s, labelZhTw: "生產中" } : s,
          ),
        },
        randomUUID(),
      ),
    ).toEqual({ kind: "SAVED" });
    c = { ...(await db.actor("membership_chengguang_owner")), locale: "zh-TW" };
    await db.sql.query(
      `UPDATE "Project" SET "templateValues" = "templateValues" || '{"deliveryMethod":"Synthetic address 100 Example Lane","notes":"Synthetic email alice@example.invalid"}'::jsonb WHERE "organizationId"='org_chengguang' AND "businessKey" IN ('CG-ORDER-006','CG-ORDER-007')`,
    );
    const workspace = await createProjectWorkspaceService(c, false).execute(c, "CG-ORDER-006");
    expect(workspace.kind).toBe("AVAILABLE");
    if (workspace.kind !== "AVAILABLE") throw Error("required");
    expect(workspace.workspace.project.templateFields).toContainEqual({
      key: "paper",
      label: "材質",
      value: "合成銅版紙",
    });
    for (const key of ["deliveryMethod", "notes"]) {
      const field = workspace.workspace.project.templateFields?.find((f) => f.key === key);
      expect(field?.value).toBeTruthy();
      const found = await createPagedProjectListService(c).execute(
        c,
        projectListQuery({ search: field!.value }),
      );
      expect(found.kind === "AVAILABLE" && found.matched).toBeGreaterThan(0);
    }
    expect(workspace.workspace.permissions.canRunComparison).toBe(false);
    expect(workspace.workspace.warnings).not.toContain("PROJECT_CONTEXT_PARTIAL");
    expect(workspace.workspace.project.area.value).toBe("");
    const closed = await createProjectWorkspaceService(c, false).execute(c, "CG-ORDER-007");
    expect(
      closed.kind === "AVAILABLE" &&
        closed.workspace.project.templateFields?.some((f) => f.label === "紙材"),
    ).toBe(true);
    const list = await createPagedProjectListService(c).execute(
      c,
      projectListQuery({ search: "合成銅版紙" }),
    );
    expect(list.kind === "AVAILABLE" && list.matched).toBe(7);
    const home = await createHomeDeskService(c, false).execute(c);
    expect(home.kind).toBe("AVAILABLE");
    if (home.kind !== "AVAILABLE") throw Error("required");
    const draft = home.decisions.find((d) => d.kind === "DRAFT_QUOTE");
    expect(draft).toBeDefined();
    expect(decisionPresentation(draft!, c.locale, [], c.firmLists).sentence).toContain("訂單");
    expect(homeExamples({ ...home, assistantEnabled: true }, c, new Set()).join(" ")).toContain(
      "訂單",
    );
    const tools = createAssistantServices(c).tools;
    const result = await tools.execute(c, {
      name: "list_jobs",
      arguments: { stageGroup: "confirmed" },
    });
    expect(result.status).toBe("OK");
    expect(JSON.stringify(result)).toContain("確認稿件");
    expect(JSON.stringify(result)).not.toMatch(/area|面積/);
    const job = await tools.execute(c, {
      name: "get_job",
      arguments: { projectKey: "CG-ORDER-006" },
    });
    expect(job.status).toBe("OK");
    expect(JSON.stringify(job)).not.toMatch(
      /paymentStatus|invoiceStatus|收款狀態|發票|template_deliveryMethod|template_notes|Example Lane|alice@example/,
    );
    const closedTool = await tools.execute(c, {
      name: "get_job",
      arguments: { projectKey: "CG-ORDER-007" },
    });
    expect(closedTool.status).toBe("OK");
    expect(JSON.stringify(closedTool)).not.toMatch(/template_deliveryMethod|template_notes/);
    expect(JSON.stringify(job)).toContain("材質");
    expect(JSON.stringify(job)).toContain("生產中");
    expect(JSON.stringify(job)).not.toMatch(/"area"|面積/);
  });
  it("hidden date is preserved through edits, omitted from reads/search, and restored on unhide", async () => {
    let c = await db.actor("membership_chengguang_owner");
    const original = tradeTemplate(c.firmLists);
    const hide = new ManageTradeTemplate(new PrismaTradeTemplateRepository(getFirmPrismaClient(c)));
    expect(
      await hide.execute(
        c,
        {
          ...original,
          fields: original.fields.map((f) =>
            f.key === "deliveryDate" ? { ...f, hidden: true } : f,
          ),
        },
        randomUUID(),
      ),
    ).toEqual({ kind: "SAVED" });
    c = await db.actor("membership_chengguang_owner");
    const save = new SaveProjectFields(new PrismaProjectTemplateRepository(getFirmPrismaClient(c))),
      values = { item: "名片", quantity: "600", paper: "合成銅版紙" },
      revision = tradeTemplate(c.firmLists).revision,
      key = randomUUID();
    expect(await save.execute(c, "CG-ORDER-001", values, revision, key)).toEqual({ kind: "SAVED" });
    expect(await save.execute(c, "CG-ORDER-001", values, revision, key)).toEqual({ kind: "SAVED" });
    const view = await createProjectWorkspaceService(c, false).execute(c, "CG-ORDER-001");
    expect(
      view.kind === "AVAILABLE" &&
        view.workspace.project.templateFields?.some((f) => f.key === "deliveryDate"),
    ).toBe(false);
    const list = await createPagedProjectListService(c).execute(
      c,
      projectListQuery({ search: "2026-12-11" }),
    );
    expect(list.kind === "AVAILABLE" && list.matched).toBe(0);
    const current = tradeTemplate(c.firmLists);
    expect(
      await hide.execute(
        c,
        {
          ...current,
          fields: current.fields.map((f) =>
            f.key === "deliveryDate" ? { ...f, hidden: false } : f,
          ),
        },
        randomUUID(),
      ),
    ).toEqual({ kind: "SAVED" });
    c = await db.actor("membership_chengguang_owner");
    const restored = await createProjectWorkspaceService(c, false).execute(c, "CG-ORDER-001");
    expect(
      restored.kind === "AVAILABLE" &&
        restored.workspace.project.templateFields?.find((f) => f.key === "deliveryDate")?.value,
    ).toBe("2026-12-11");
    const outsider = await db.actor("membership_horizon_admin"),
      viewer = await db.actor("membership_horizon_viewer");
    expect(
      await new SaveProjectFields(
        new PrismaProjectTemplateRepository(getFirmPrismaClient(outsider)),
      ).execute(outsider, "CG-ORDER-001", values, revision, randomUUID()),
    ).toEqual({ kind: "UNAVAILABLE" });
    expect(
      await new SaveProjectFields(
        new PrismaProjectTemplateRepository(getFirmPrismaClient(viewer)),
      ).execute(viewer, "CG-ORDER-001", values, revision, randomUUID()),
    ).toEqual({ kind: "UNAVAILABLE" });
  });
  it("drafts and issues an uncategorized print quote from Inquiry without a comparison", async () => {
    const c = await db.actor("membership_chengguang_owner"),
      firm = getFirmPrismaClient(c),
      secret = "synthetic-print-quote-signing-secret-only",
      codec = new SignedQuoteIssueCodec(secret),
      repository = new PrismaQuoteIssueRepository(firm);
    const saved = await new SaveQuoteDraft(
      new PrismaQuoteDraftRepository(firm),
      new SignedDraftPreparationCodec(secret),
    ).execute(c, {
      projectKey: "CG-ORDER-001",
      baseVersionId: null,
      idempotencyKey: randomUUID(),
      preparationToken: null,
      sections: [
        {
          title: "Cards",
          categoryId: null,
          lines: [
            {
              kind: "ITEM",
              description: "Cards",
              quantity: "500",
              unit: "張",
              unitPrice: "2",
              remark: "",
            },
          ],
        },
      ],
      discount: { amount: "0", label: "" },
    });
    expect(saved.kind).toBe("SAVED");
    if (saved.kind !== "SAVED") throw Error(JSON.stringify(saved));
    const prepared = await new PrepareQuoteIssue(repository, codec).execute(c, {
      projectKey: "CG-ORDER-001",
      versionId: saved.versionId,
      options: { language: "zh-TW", attention: "", terms: "" },
    });
    expect(prepared.kind).toBe("PREPARED");
    if (prepared.kind !== "PREPARED") throw Error(JSON.stringify(prepared));
    expect(
      (
        await new IssueQuote(repository, codec).execute(c, {
          projectKey: "CG-ORDER-001",
          token: prepared.token,
          idempotencyKey: randomUUID(),
        })
      ).kind,
    ).toBe("ISSUED");
    expect(
      (
        await firm.project.findFirstOrThrow({
          where: { organizationId: c.organizationId, businessKey: "CG-ORDER-001" },
        })
      ).stage,
    ).toBe("DISCOVERY");
  });
});
