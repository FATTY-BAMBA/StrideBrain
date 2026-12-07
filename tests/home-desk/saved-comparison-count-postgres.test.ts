import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { assistantDatabase } from "../assistant/database-fixture";
import { priceItem, priceJob, priceServices } from "../price-list/fixtures";
import { createComparisonServices, createHomeDeskService } from "../database/context-services";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("Home saved-comparison statement budget", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  beforeAll(async () => {
    db = await assistantDatabase();
  });
  afterAll(async () => {
    await db?.close();
  });
  it("uses the same wire statement count with 0, 1, 3 and 10 current compared open jobs", async () => {
    const owner = await db.actor();
    const jobs = [];
    for (let i = 0; i < 10; i++) {
      const job = await priceJob(owner);
      const saved = await priceServices().save.execute(
        { ...owner, requestId: randomUUID() },
        {
          projectKey: job.projectKey,
          baseVersionId: null,
          preparationToken: null,
          idempotencyKey: randomUUID(),
          sections: [{ title: "Ceilings", categoryId: "DEMOLITION_CEILING", lines: [priceItem()] }],
          discount: { label: "", amount: "0" },
        },
      );
      expect(saved.kind).toBe("SAVED");
      jobs.push(job);
    }
    const comparisons = createComparisonServices();
    const counts: number[] = [];
    let completed = 0;
    for (const count of [0, 1, 3, 10]) {
      while (completed < count) {
        const job = jobs[completed++]!;
        const run = await comparisons.runComparison.execute(
          { ...owner, requestId: randomUUID() },
          job.projectKey,
        );
        if (run.kind !== "COMPLETE") throw Error(run.kind);
        const economics = await comparisons.runEconomics.execute(
          { ...owner, requestId: randomUUID() },
          run.result.run.id,
          run.result.defaultSelectedProjectKeys,
        );
        expect("result" in economics).toBe(true);
        expect((await comparisons.getHomeComparison.execute(owner, job.projectKey))?.kind).toBe(
          "AVAILABLE",
        );
      }
      const query = vi.spyOn(Client.prototype, "query");
      try {
        const home = await createHomeDeskService().execute({ ...owner, requestId: randomUUID() });
        counts.push(query.mock.calls.length);
        expect(home.kind).toBe("AVAILABLE");
        if (home.kind === "AVAILABLE") expect(home.decisionsUnavailable).toBe(false);
      } finally {
        query.mockRestore();
      }
    }
    console.info("HOME_COMPARED_COUNTS", JSON.stringify({ compared: [0, 1, 3, 10], counts }));
    expect(new Set(counts).size).toBe(1);
    expect(counts[3]).toBeLessThanOrEqual(30);
  }, 120_000);
});
