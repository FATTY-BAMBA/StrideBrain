import { randomUUID, createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  ProjectTemplateRepository,
  FieldSave,
} from "@/repositories/ports/project-template-repository";
import {
  isTemplate,
  finishedTemplate,
  validateTemplateValues,
} from "@/modules/trade-templates/domain/template";
export class PrismaProjectTemplateRepository implements ProjectTemplateRepository {
  constructor(private readonly db: PrismaClient) {}
  async save(
    c: RuntimeContext,
    key: string,
    values: unknown,
    revision: number,
    idempotencyKey: string,
  ): Promise<FieldSave> {
    if (!c.capabilities.has("project:read") || !c.capabilities.has("project:update"))
      return { kind: "UNAVAILABLE" };
    const hash = createHash("sha256")
      .update(JSON.stringify([key, values, revision]))
      .digest("hex");
    return this.db.$transaction(async (tx) => {
      const member = await tx.membership.findFirst({
        where: {
          id: c.membershipId,
          personId: c.userId,
          organizationId: c.organizationId,
          active: true,
          role: c.role,
        },
        select: { id: true },
      });
      if (!member) return { kind: "UNAVAILABLE" };
      // Serialize with template changes; readers never see a save validated against half a change.
      const orgs = await tx.$queryRaw<
        Array<{ tradeTemplate: unknown }>
      >`SELECT "tradeTemplate" FROM "Organization" WHERE id=${c.organizationId} FOR SHARE`;
      const org = orgs[0];
      if (!org || !isTemplate(org.tradeTemplate)) return { kind: "UNAVAILABLE" };
      const access =
        c.role === "ORGANIZATION_ADMIN"
          ? Prisma.sql`true`
          : Prisma.sql`EXISTS(SELECT 1 FROM "ProjectAssignment" a WHERE a."projectId"=p.id AND a."organizationId"=${c.organizationId} AND a."membershipId"=${c.membershipId})`;
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          stage: string;
          templateValues: Record<string, string>;
          templateSnapshot: unknown;
        }>
      >(
        Prisma.sql`SELECT p.id,p.status,p.stage,p."templateValues",p."templateSnapshot" FROM "Project" p WHERE p."organizationId"=${c.organizationId} AND p."businessKey"=${key} AND p."deletedAt" IS NULL AND ${access} FOR UPDATE`,
      );
      const row = rows[0];
      if (!row) return { kind: "UNAVAILABLE" };
      const replay = await tx.auditEvent.findUnique({
        where: {
          organizationId_idempotencyKey: { organizationId: c.organizationId, idempotencyKey },
        },
      });
      if (replay)
        return {
          kind:
            replay.eventType === "PROJECT_TEMPLATE_FIELDS_UPDATED" &&
            replay.actorMembershipId === c.membershipId &&
            (replay.payload as { hash?: string }).hash === hash
              ? "SAVED"
              : "CONFLICT",
        };
      const template = finishedTemplate(
        org.tradeTemplate,
        row.templateSnapshot,
        row.status,
        row.stage,
      );
      if (template.revision !== revision) return { kind: "CONFLICT" };
      const validated = validateTemplateValues(template, values, row.templateValues);
      if (Object.keys(validated.errors).length) return { kind: "INVALID" };
      await tx.$executeRaw`UPDATE "Project" SET "templateValues"=${JSON.stringify(validated.values)}::jsonb,"updatedAt"=now() WHERE id=${row.id} AND "organizationId"=${c.organizationId}`;
      await tx.auditEvent.create({
        data: {
          id: randomUUID(),
          organizationId: c.organizationId,
          actorMembershipId: c.membershipId,
          eventType: "PROJECT_TEMPLATE_FIELDS_UPDATED",
          requestId: c.requestId,
          idempotencyKey,
          result: "SAVED",
          payload: {
            hash,
            projectId: row.id,
            templateRevision: revision,
            previous: row.templateValues,
            values: validated.values,
          },
        },
      });
      return { kind: "SAVED" };
    });
  }
}
