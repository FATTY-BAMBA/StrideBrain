import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "../../../.generated/prisma/client";
export const readUnits = new AsyncLocalStorage<{
  firm: string;
  tx: Prisma.TransactionClient;
  failed: boolean;
}>();
export function assertOutsideFirmReadUnit() {
  const unit = readUnits.getStore();
  if (unit) {
    unit.failed = true;
    throw new Error("NETWORK_IN_READ_UNIT");
  }
}
