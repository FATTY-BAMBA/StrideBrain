import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient, Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { AssistantStepsPort } from "@/repositories/ports/assistant-steps";
import type { AssistantDatabaseStep } from "@/repositories/prisma/assistant-database-step";
import { createRequestReads } from "./request-reads";
import { runFirmReads } from "./prisma";
import { readUnits } from "./read-unit-scope";

/** Scoped to one factory/request, and each run replaces its snapshot. */
export function assistantSteps(db: PrismaClient, boundContext: RuntimeContext) {
  const store = new AsyncLocalStorage<AssistantDatabaseStep>();
  const current = () => store.getStore();
  async function snapshot(
    context: RuntimeContext,
    tx: Prisma.TransactionClient,
    kind: AssistantDatabaseStep["kind"],
  ) {
    const member = await tx.membership.findFirst({
      where: {
        id: context.membershipId,
        organizationId: context.organizationId,
        personId: context.userId,
        role: context.role,
        active: true,
      },
      select: { id: true },
    });
    return { active: !!member, reads: createRequestReads(context), kind, transaction: tx };
  }
  const boundaries: AssistantStepsPort = {
    read: (context, work) =>
      runFirmReads(boundContext, async () => store.run(await snapshot(context, db, "read"), work)),
    reserve: (context, work) =>
      db.$transaction(async (tx) => {
        // Same reservation lock, now acquired before the shared in-transaction check.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${context.organizationId}, 39))::text`;
        return store.run(await snapshot(context, tx, "reservation"), work);
      }),
  };
  async function tool<T>(
    context: RuntimeContext,
    isolation: "Serializable" | "RepeatableRead" | undefined,
    work: () => Promise<T>,
    timeout = 20000,
  ) {
    if (!isolation) return boundaries.read(context, work);
    // These tools already own explicit transactions; bind their sequential readers
    // to that unit, retaining its isolation. The ordinary client still rejects nesting.
    if (readUnits.getStore()) throw new Error("NESTED_READ_UNIT");
    for (let attempt = 0; ; attempt++) {
      try {
        return await db.$transaction(
          async (tx) => {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
            const unit = { firm: boundContext.organizationId, tx, failed: false };
            const result = await readUnits.run(unit, async () =>
              store.run(await snapshot(context, tx, "tool"), work),
            );
            if (unit.failed) throw new Error("READ_UNIT_FAILED");
            return result;
          },
          { isolationLevel: isolation, timeout },
        );
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
        if (isolation !== "Serializable" || code !== "P2034" || attempt >= 2) throw error;
      }
    }
  }
  // Only the reservation's callbacks use its write transaction. Reads use the
  // existing firm read-unit dispatch, which continues to reject nested transactions.
  const database = new Proxy(db, {
    get(target, key) {
      const step = current();
      if (step?.kind === "reservation") {
        if (key === "$transaction") throw new Error("TRANSACTION_IN_RESERVATION_STEP");
        return Reflect.get(step.transaction!, key);
      }
      return Reflect.get(target, key);
    },
  });
  return { boundaries, tool, current, database };
}
