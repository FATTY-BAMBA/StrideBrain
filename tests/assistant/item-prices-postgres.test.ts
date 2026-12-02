import { AnswerFactRegistry } from "@/modules/assistant/domain/fact-answers";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "./database-fixture";
import { createAssistantServices } from "../database/context-services";
import { createPriceListService } from "../database/context-services";
import { issuedPrice, priceItem, priceJob } from "../price-list/fixtures";
import { formatMoney } from "@/modules/finance/format-money";
import { modelFacts } from "@/modules/assistant/domain/redaction";
const suite =
  (process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL)
    ? describe
    : describe.skip;
suite("item prices use the page read without sending client identities", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>,
    first: Awaited<ReturnType<typeof priceJob>>,
    newer: typeof first,
    target: typeof first;
  beforeAll(async () => {
    db = await assistantDatabase();
    const owner = await db.actor();
    first = await priceJob(owner);
    newer = await priceJob(owner);
    target = await priceJob(owner, first.clientKey);
    await issuedPrice(
      owner,
      first,
      [priceItem("天花板 Ceiling", "3200")],
      new Date("2026-11-24T00:00:00Z"),
    );
    await issuedPrice(
      owner,
      newer,
      [
        ...Array.from({ length: 7 }, (_, i) =>
          priceItem(i ? `天花板 Ceiling ${i}` : "天花板 Ceiling", "3500"),
        ),
        priceItem("天花板 Ceiling", "1000", "m²"),
      ],
      new Date("2026-11-25T00:00:00Z"),
    );
    for (const member of [
      "membership_horizon_mei",
      "membership_horizon_finance",
      "membership_horizon_viewer",
    ])
      for (const job of [first, target])
        await db.sql.query(
          'INSERT INTO "ProjectAssignment" (id,"organizationId","projectId","membershipId","canReadActuals","canCreateAction") VALUES ($1,$2,$3,$4,false,false)',
          [randomUUID(), owner.organizationId, job.projectId, member],
        );
  }, 30000);
  afterAll(async () => {
    await db?.close();
  });
  it("prefers a matching unit and keeps description results when the requested unit is unstored", async () => {
    const c = await db.actor();
    const tools = createAssistantServices().tools;
    for (const unit of ["ping", "坪", "m²"]) {
      const result = await tools.execute(c, {
        name: "get_price_list_item_last_prices",
        arguments: { description: "天花板 Ceiling", unit },
      });
      expect(result.status).toBe("OK");
      const rows = result.sources.filter((s) => s.countSourceId);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((s) => ["坪", "m²"].includes(String(s.facts.unit)))).toBe(true);
      if (unit !== "ping") expect(rows[0]!.facts.unit).toBe(unit);
      expect(rows.length).toBeLessThanOrEqual(5);
    }
  });
  it.each([
    ["owner", "membership_horizon_admin", true],
    ["assigned manager", "membership_horizon_mei", true],
    ["unassigned manager", "membership_horizon_mei", false],
    ["finance", "membership_horizon_finance", true],
    ["Viewer", "membership_horizon_viewer", true],
  ] as const)("%s has exactly the price fields of their page", async (_role, member, assigned) => {
    const c = await db.actor(member),
      projectKey = assigned ? target.projectKey : newer.projectKey;
    const page = await createPriceListService().execute(c, {
      mode: "LIST",
      search: "天花板",
      unit: "坪",
      page: 1,
      projectKey,
    });
    const tool = await createAssistantServices().tools.execute(c, {
      name: "get_price_list_item_last_prices",
      arguments: { description: "天花板", unit: "坪", projectKey },
    });
    if (page.kind !== "AVAILABLE") {
      expect(tool).toEqual({ status: "UNAVAILABLE", sources: [] });
      return;
    }
    expect(tool.sources.filter((s) => s.countSourceId).map((s) => modelFacts(s.facts))).toEqual(
      page.rows.slice(0, 5).map((row) => ({
        description: row.description,
        unit: row.unit,
        lastPrice: formatMoney(row.unitPrice, row.currency),
        lastQuoted: row.issuedOn,
        timesQuoted: row.timesQuoted,
        documentNumber: row.documentNumber,
        ...(row.clientPrice
          ? {
              clientLastPrice: formatMoney(row.clientPrice.unitPrice, row.clientPrice.currency),
              clientLastQuoted: row.clientPrice.issuedOn,
              clientDocumentNumber: row.clientPrice.documentNumber,
            }
          : {}),
      })),
    );
    expect(JSON.stringify(tool.sources)).not.toMatch(
      /clientName|clientId|contactPerson|contactEmail/,
    );
    if (member === "membership_horizon_admin")
      expect(tool.sources[0]?.facts).toMatchObject({
        lastPrice: "NT$3,500",
        clientLastPrice: "NT$3,200",
        clientLastQuoted: "2026-11-24",
        timesQuoted: 2,
      });
    else expect(tool.sources[0]?.facts).toMatchObject({ lastPrice: "NT$3,200", timesQuoted: 1 });
  });
  it("bounds results, accepts the optional unit, and keeps search parameterized", async () => {
    const c = await db.actor(),
      tools = createAssistantServices().tools;
    expect(
      (
        await tools.execute(c, {
          name: "get_price_list_item_last_prices",
          arguments: { description: "Ceiling" },
        })
      ).sources.filter((s) => s.countSourceId),
    ).toHaveLength(5);
    const otherUnit = await tools.execute(c, {
      name: "get_price_list_item_last_prices",
      arguments: { description: "Ceiling", unit: "m²" },
    });
    expect(otherUnit.sources.filter((s) => s.countSourceId)).toHaveLength(5);
    expect(otherUnit.sources.at(-1)?.facts).toEqual({ count: 5 });
    expect(otherUnit.sources[0]?.facts.unit).toBe("m²");
    expect(otherUnit.sources[0]?.facts.lastPrice).toBe("NT$1,000");
    for (const description of ["x' OR TRUE --", "%", "_"])
      expect(
        (
          await tools.execute(c, {
            name: "get_price_list_item_last_prices",
            arguments: { description },
          })
        ).sources,
      ).toEqual([]);
    expect(
      (
        await tools.execute(c, {
          name: "get_price_list_item_last_prices",
          arguments: { description: "x".repeat(501) },
        })
      ).status,
    ).toBe("UNAVAILABLE");
    const foreign = await db.actor("membership_northern_owner");
    expect(
      (
        await tools.execute(foreign, {
          name: "get_price_list_item_last_prices",
          arguments: { description: "Ceiling", projectKey: target.projectKey },
        })
      ).sources,
    ).toEqual([]);
  });
  it("registers one whole-list ref for five item rows and keeps every price under its own item", async () => {
    const c = await db.actor();
    const result = await createAssistantServices().tools.execute(c, {
      name: "get_price_list_item_last_prices",
      arguments: { description: "Ceiling" },
    });
    const registry = new AnswerFactRegistry(c.locale);
    registry.register(result.sources);
    const list = registry.modelSources(result.sources).find((source) => source.list)!.list!;
    const rendered = registry.render({
      parts: [{ say: "RECORDS_SHOW" }, { show: list.ref }],
      followUps: [],
    });
    expect(rendered.kind).toBe("ACCEPTED");
    if (rendered.kind !== "ACCEPTED") throw Error("LIST_REQUIRED");
    expect(rendered.selection.shown).toHaveLength(1);
    expect(rendered.answer.sourceIds).toHaveLength(6);
    for (const row of result.sources.filter((source) => source.countSourceId)) {
      const line = rendered.answer.text
        .split("\n")
        .find(
          (line) =>
            line.startsWith(`${row.facts.description} · `) &&
            line.includes(String(row.facts.unit)) &&
            line.includes(String(row.facts.lastPrice)),
        );
      expect(line).toContain(row.facts.lastPrice);
      expect(line).toContain(row.facts.unit);
    }
    expect(rendered.answer.text).toContain("5");
  });
  it("never sends an excluded source or a price derived from it", async () => {
    const c = await db.actor(),
      service = createAssistantServices();
    await service.control.execute(
      { ...c, requestId: randomUUID() },
      {
        target: "PROJECT",
        projectKey: newer.projectKey,
        enabled: true,
        idempotencyKey: randomUUID(),
      },
    );
    expect(
      (
        await service.tools.execute(c, {
          name: "get_price_list_item_last_prices",
          arguments: { description: "Ceiling", projectKey: target.projectKey },
        })
      ).sources,
    ).toEqual([]);
    await service.control.execute(
      { ...c, requestId: randomUUID() },
      {
        target: "PROJECT",
        projectKey: newer.projectKey,
        enabled: false,
        idempotencyKey: randomUUID(),
      },
    );
    await service.control.execute(
      { ...c, requestId: randomUUID() },
      {
        target: "PROJECT",
        projectKey: first.projectKey,
        enabled: true,
        idempotencyKey: randomUUID(),
      },
    );
    const result = await service.tools.execute(c, {
      name: "get_price_list_item_last_prices",
      arguments: { description: "Ceiling", unit: "坪" },
    });
    // The newest source is allowed, but count=2 would still disclose the excluded older quote.
    expect(result.sources.some((s) => s.facts.description === "天花板 Ceiling")).toBe(false);
    expect(result.sources.filter((s) => s.countSourceId)).toHaveLength(5);
  });
});
