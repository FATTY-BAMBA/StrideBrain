import { beforeEach, expect, it, vi } from "vitest";
import { jobContext } from "../projects/job-fixture";
const state = vi.hoisted(() => ({ memo: new Map<unknown, unknown>() }));
vi.mock("react", () => ({
  cache: (fn: () => unknown) => () => {
    if (!state.memo.has(fn)) state.memo.set(fn, fn());
    return state.memo.get(fn);
  },
}));
import { registerRequestIdentity, requestReads } from "@/lib/server/request-reads";
import { requestProject } from "@/repositories/prisma/request-project";
beforeEach(() => state.memo.clear());
it("shares only a fresh identity's request and retains locale-only sharing", async () => {
  const context = jobContext();
  expect(requestReads(context)).toBeUndefined();
  registerRequestIdentity(context);
  const reads = requestReads(context)!;
  const load = vi.fn(async () => ({ id: "one" }));
  expect(await reads.read("row", load)).toEqual({ id: "one" });
  expect(await reads.read("row", load)).toEqual({ id: "one" });
  expect(load).toHaveBeenCalledTimes(1);
  expect(requestReads({ ...context, locale: "zh-TW" })).toBe(reads);
  for (const changed of [
    { organizationId: "other" },
    { membershipId: "other" },
    { userId: "other" },
    { capabilities: new Set(context.capabilities) },
    { requestId: "next" },
  ])
    expect(requestReads({ ...context, ...changed })).toBeUndefined();
  // A new render cannot observe the previous render's rows, even for the same member.
  state.memo.clear();
  expect(requestReads(context)).toBeUndefined();
  registerRequestIdentity(context);
  await requestReads(context)!.read("row", load);
  expect(load).toHaveBeenCalledTimes(2);
});
it("checks a project once; unreadable and missing take the same read and return null", async () => {
  for (const row of [
    null,
    { id: "not-assigned", organizationId: "org_horizon", businessKey: "OTHER" },
  ]) {
    const context = jobContext({ assignedProjectIds: new Set() });
    registerRequestIdentity(context);
    const db = { project: { findFirst: vi.fn().mockResolvedValue(row) } };
    const reads = requestReads(context)!;
    expect(await requestProject(db as never, reads, context, "OTHER")).toBeNull();
    expect(await requestProject(db as never, reads, context, "OTHER")).toBeNull();
    expect(db.project.findFirst).toHaveBeenCalledTimes(1);
    expect(db.project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: context.organizationId,
          businessKey: "OTHER",
          deletedAt: null,
          assignments: {
            some: { organizationId: context.organizationId, membershipId: context.membershipId },
          },
        },
      }),
    );
  }
});
it("evicts a rejected read for the next caller while current waiters share its error", async () => {
  const context = jobContext();
  registerRequestIdentity(context);
  const reads = requestReads(context)!;
  const failure = Object.assign(new Error("serialization"), { code: "P2034" });
  let reject!: (error: Error) => void;
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((_, no) => {
          reject = no;
        }),
    )
    .mockResolvedValue({ id: "recovered" });
  const first = reads.read("row", load);
  const waiting = reads.read("row", load);
  expect(waiting).toBe(first);
  const outcomes = Promise.allSettled([first, waiting]);
  reject(failure);
  expect(await outcomes).toEqual([
    { status: "rejected", reason: failure },
    { status: "rejected", reason: failure },
  ]);
  const recovered = await reads.read("row", load);
  expect(recovered).toEqual({ id: "recovered" });
  expect(await reads.read("row", load)).toBe(recovered);
  expect(load).toHaveBeenCalledTimes(2);
});
