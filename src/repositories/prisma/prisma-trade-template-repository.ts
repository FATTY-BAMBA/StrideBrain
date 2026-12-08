import { randomUUID, createHash } from "node:crypto";
import type { PrismaClient, Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  TradeTemplateRepositoryPort,
  TemplateSaveResult,
} from "@/repositories/ports/trade-template-repository";
import { canManageTemplate } from "@/modules/trade-templates/application/manage-template";
import { editTemplate, isTemplate } from "@/modules/trade-templates/domain/template";
export class PrismaTradeTemplateRepository implements TradeTemplateRepositoryPort {
  constructor(private readonly db: PrismaClient) {}
  async save(
    context: RuntimeContext,
    input: unknown,
    idempotencyKey: string,
  ): Promise<TemplateSaveResult> {
    if (!canManageTemplate(context)) return { kind: "UNAVAILABLE" };
    const organizationId = context.organizationId;
    const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
    return this.db.$transaction(async (tx) => {
      const member = await tx.membership.findFirst({
        where: {
          id: context.membershipId,
          organizationId,
          personId: context.userId,
          active: true,
          role: "ORGANIZATION_ADMIN",
        },
        select: { id: true },
      });
      if (!member) return { kind: "UNAVAILABLE" };
      await tx.$queryRaw`SELECT id FROM "Organization" WHERE id=${organizationId} FOR UPDATE`;
      const replay = await tx.auditEvent.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
      });
      if (replay)
        return {
          kind:
            replay.actorMembershipId === context.membershipId &&
            replay.eventType === "TRADE_TEMPLATE_UPDATED" &&
            (replay.payload as { fingerprint?: string }).fingerprint === fingerprint
              ? "SAVED"
              : "CONFLICT",
        };
      const org = await tx.organization.findUnique({
        where: { id: organizationId },
        select: { tradeTemplate: true },
      });
      if (!org || !isTemplate(org.tradeTemplate)) return { kind: "UNAVAILABLE" };
      if ((input as { revision?: unknown })?.revision !== org.tradeTemplate.revision)
        return { kind: "CONFLICT" };
      const updated = editTemplate(org.tradeTemplate, input);
      if (!updated) return { kind: "INVALID" };
      await tx.organization.update({
        where: { id: organizationId },
        data: { tradeTemplate: updated as unknown as Prisma.InputJsonValue },
      });
      await tx.auditEvent.create({
        data: {
          id: randomUUID(),
          organizationId,
          actorMembershipId: context.membershipId,
          eventType: "TRADE_TEMPLATE_UPDATED",
          requestId: context.requestId,
          idempotencyKey,
          payload: {
            fingerprint,
            previousRevision: org.tradeTemplate.revision,
            newRevision: updated.revision,
            template: updated,
          } as unknown as Prisma.InputJsonValue,
          result: "SAVED",
        },
      });
      return { kind: "SAVED" };
    });
  }
}
