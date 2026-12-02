import type { Prisma } from "../../../.generated/prisma/client";
import type { RequestReads } from "@/repositories/ports/request-reads";
/** One transaction's fresh authority; never a whole-turn or process cache. */
export type AssistantDatabaseStep = {
  active: boolean;
  reads: RequestReads;
  kind: "read" | "tool" | "reservation";
  transaction?: Prisma.TransactionClient;
};
