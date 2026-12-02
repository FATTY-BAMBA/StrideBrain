import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantSteps } from "@/lib/server/assistant-steps";
import { jobContext } from "../projects/job-fixture";

it.each([15000, 20000])(
  "retries a Serializable tool with fresh authority and rows (%i ms)",
  async (timeout) => {
    const context = jobContext();
    const transactions: unknown[] = [];
    const member = vi.fn().mockResolvedValue({ id: context.membershipId });
    const db = {
      $transaction: vi.fn(async (work) => {
        const tx = { membership: { findFirst: member }, $executeRaw: vi.fn() };
        transactions.push(tx);
        return work(tx);
      }),
    };
    const steps = assistantSteps(db as never, context);
    const reads: unknown[] = [];
    const load = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("retry"), { code: "P2034" }))
      .mockResolvedValue({ status: "OK", sources: [] });
    const result = await steps.tool(
      context,
      "Serializable",
      () => {
        reads.push(steps.current()!.reads);
        return steps.current()!.reads.read("quote", load);
      },
      timeout,
    );
    expect(result).toEqual({ status: "OK", sources: [] });
    expect(member).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledTimes(2);
    expect(transactions[0]).not.toBe(transactions[1]);
    expect(reads[0]).not.toBe(reads[1]);
    expect(db.$transaction).toHaveBeenCalledTimes(2);
    expect(db.$transaction).toHaveBeenLastCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
      timeout,
    });
    expect(steps.current()).toBeUndefined();
  },
);
it.each([
  ["P2034", 3],
  ["P2002", 1],
  ["P2028", 1],
])("propagates %s unchanged after exactly %i attempts", async (code, attempts) => {
  const context = jobContext();
  const member = vi.fn().mockResolvedValue({ id: context.membershipId });
  const db = {
    $transaction: vi.fn(async (work) =>
      work({ membership: { findFirst: member }, $executeRaw: vi.fn() }),
    ),
  };
  const steps = assistantSteps(db as never, context);
  const failure = Object.assign(new Error("failed"), { code });
  const work = vi.fn().mockRejectedValue(failure);
  await expect(steps.tool(context, "Serializable", work)).rejects.toBe(failure);
  expect(work).toHaveBeenCalledTimes(attempts);
  expect(member).toHaveBeenCalledTimes(attempts);
  expect(steps.current()).toBeUndefined();
});
