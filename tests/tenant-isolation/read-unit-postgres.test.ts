import { vi, expect, it } from "vitest";
vi.mock("server-only", () => ({}));
import { getFirmPrismaClient, withFirmReadUnit } from "@/lib/server/prisma";
import { jobContext } from "../projects/job-fixture";
import { ResendSignInMail } from "@/modules/sign-in/infrastructure/resend-mail";
import { GeminiAssistantModel } from "@/modules/assistant/infrastructure/gemini-model";
const test = process.env.DATABASE_URL ? it : it.skip;
test("read unit uses one transaction, rejects writes, nested transactions and swallowed errors", async () => {
  const c = jobContext(),
    db = getFirmPrismaClient(c);
  await withFirmReadUnit(c, async () => {
    const [a, b] = await Promise.all([
      db.$queryRaw<{ id: string }[]>`SELECT txid_current()::text id`,
      db.$queryRaw<{ id: string }[]>`SELECT txid_current()::text id`,
    ]);
    expect(a[0]!.id).toBe(b[0]!.id);
    expect(await db.project.count()).toBeGreaterThan(0);
  });
  await expect(
    withFirmReadUnit(c, async () => {
      await db.project.updateMany({ data: { nameEn: "forbidden" } });
    }),
  ).rejects.toThrow();
  await expect(
    withFirmReadUnit(c, async () => {
      await db.$transaction((tx) => tx.project.count());
    }),
  ).rejects.toThrow("TRANSACTION_IN_READ_UNIT");
  await expect(
    withFirmReadUnit(c, async () => {
      await db.$queryRawUnsafe("SELECT * FROM no_such_table").catch(() => null);
    }),
  ).rejects.toThrow("READ_UNIT_FAILED");
  await expect(withFirmReadUnit(c, () => withFirmReadUnit(c, async () => 1))).rejects.toThrow(
    "NESTED_READ_UNIT",
  );
});
test("lazy operations implement catch/finally and execute exactly once", async () => {
  const db = getFirmPrismaClient(jobContext());
  const op = db.$queryRaw<{ value: number }[]>`SELECT random() AS value`;
  let finalized = 0;
  const first = await op.finally(() => {
    finalized++;
  });
  expect(await op).toEqual(first);
  expect(await op.catch(() => [])).toEqual(first);
  expect(finalized).toBe(1);
  expect(await db.$queryRawUnsafe("SELECT * FROM missing_table").catch(() => "caught")).toBe(
    "caught",
  );
});
test("provider and mail ports refuse calls inside a read unit before network", async () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  try {
    const model = new GeminiAssistantModel("synthetic", "synthetic", request);
    await expect(withFirmReadUnit(jobContext(), () => model.generate({} as never))).rejects.toThrow(
      "NETWORK_IN_READ_UNIT",
    );
    await expect(
      withFirmReadUnit(jobContext(), () => new ResendSignInMail("x", "x", "x").send({} as never)),
    ).rejects.toThrow("NETWORK_IN_READ_UNIT");
    expect(request).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
