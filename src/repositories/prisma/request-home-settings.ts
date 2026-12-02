import type { Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { RequestReads } from "@/repositories/ports/request-reads";
/** Home and the new-job affordance share settings only within an authenticated render. */
export function requestHomeSettings(
  db: Prisma.TransactionClient,
  reads: RequestReads,
  context: RuntimeContext,
) {
  if (!reads.owns(context) || !context.capabilities.has("project:read"))
    return Promise.resolve(null);
  return reads.read("home-settings", () =>
    db.organization.findFirst({
      where: { id: context.organizationId },
      select: { timezone: true, assistantEnabled: true },
    }),
  );
}
