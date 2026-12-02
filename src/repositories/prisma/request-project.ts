import type { Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { RequestReads } from "@/repositories/ports/request-reads";
import { AuthorizationService } from "@/modules/authorization/authorization-service";

/** Permission and common project fields scoped to one render or freshly authorized assistant step. Writers use their own checks. */
export function requestProject(
  db: Prisma.TransactionClient,
  reads: RequestReads,
  context: RuntimeContext,
  key: string,
) {
  if (!reads.owns(context) || !context.capabilities.has("project:read"))
    return Promise.resolve(null);
  return reads.read(`project:${key}`, async () => {
    const row = await db.project.findFirst({
      where: {
        organizationId: context.organizationId,
        businessKey: key,
        deletedAt: null,
        ...(context.role === "ORGANIZATION_ADMIN"
          ? {}
          : {
              assignments: {
                some: {
                  organizationId: context.organizationId,
                  membershipId: context.membershipId,
                },
              },
            }),
      },
      select: {
        id: true,
        organizationId: true,
        businessKey: true,
        updatedAt: true,
        siteAddress: true,
        aiExcluded: true,
      },
    });
    return row && new AuthorizationService().canReadProject(context, row.id).allowed ? row : null;
  });
}
