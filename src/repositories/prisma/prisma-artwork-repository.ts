import { randomUUID, createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import {
  artworkApproval,
  isTemplate,
  finishedTemplate,
} from "@/modules/trade-templates/domain/template";
import { mayWriteArtwork, safeFileName } from "@/modules/artwork/domain/policy";
import type {
  ArtworkRepositoryPort,
  ArtworkCommand,
  ArtworkMutation,
  ArtworkView,
} from "@/repositories/ports/artwork-repository";
export class PrismaArtworkRepository implements ArtworkRepositoryPort {
  constructor(private readonly db: PrismaClient) {}
  private async project(
    tx: Prisma.TransactionClient,
    c: RuntimeContext,
    key: string,
    write = false,
  ) {
    if (!c.capabilities.has("project:read") || (write && !mayWriteArtwork(c))) return null;
    const member = await tx.membership.findFirst({
      where: {
        id: c.membershipId,
        organizationId: c.organizationId,
        personId: c.userId,
        role: c.role,
        active: true,
      },
      select: { id: true },
    });
    if (!member) return null;
    const p = await tx.project.findFirst({
      where: {
        organizationId: c.organizationId,
        businessKey: key,
        deletedAt: null,
        ...(c.role === "ORGANIZATION_ADMIN"
          ? {}
          : {
              assignments: {
                some: { organizationId: c.organizationId, membershipId: c.membershipId },
              },
            }),
      },
      select: {
        id: true,
        businessKey: true,
        stage: true,
        status: true,
        client: { select: { organizationId: true, nameEn: true, nameZhTw: true } },
        organization: { select: { tradeTemplate: true } },
      },
    });
    return p &&
      p.client.organizationId === c.organizationId &&
      isTemplate(p.organization.tradeTemplate) &&
      artworkApproval(p.organization.tradeTemplate)
      ? { ...p, template: p.organization.tradeTemplate }
      : null;
  }
  async read(c: RuntimeContext, key: string): Promise<ArtworkView | null> {
    return this.db.$transaction(async (tx) => {
      const p = await this.project(tx, c, key);
      if (!p) return null;
      const fields = await tx.$queryRaw<
        { templateValues: Record<string, string>; templateSnapshot: unknown }[]
      >`SELECT "templateValues", "templateSnapshot" FROM "Project" WHERE id=${p.id} AND "organizationId"=${c.organizationId}`;
      const rows = await tx.artworkVersion.findMany({
        where: { organizationId: c.organizationId, projectId: p.id },
        orderBy: { versionNumber: "desc" },
      });
      const people = await tx.membership.findMany({
        where: {
          organizationId: c.organizationId,
          id: {
            in: [
              ...new Set(
                rows.flatMap((r) => [r.uploadedBy, ...(r.approvedBy ? [r.approvedBy] : [])]),
              ),
            ],
          },
        },
        select: { id: true, person: { select: { nameEn: true, nameZhTw: true } } },
      });
      const name = (id: string) => {
        const p = people.find((p) => p.id === id)?.person;
        return p ? (c.locale === "zh-TW" ? p.nameZhTw : p.nameEn) : "—";
      };
      return {
        projectId: p.id,
        reference: p.businessKey,
        stage: p.stage,
        clientName: c.locale === "zh-TW" ? p.client.nameZhTw : p.client.nameEn,
        template: finishedTemplate(p.template, fields[0]?.templateSnapshot, p.status, p.stage),
        values: fields[0]?.templateValues ?? {},
        canWrite: mayWriteArtwork(c),
        canRemove: mayWriteArtwork(c) && c.role === "ORGANIZATION_ADMIN",
        versions: rows.map((r) => ({
          ...r,
          uploadedBy: name(r.uploadedBy),
          approvedBy: r.approvedBy ? name(r.approvedBy) : null,
          createdAt: r.createdAt.toISOString(),
          approvedAt: r.approvedAt?.toISOString() ?? null,
          removedAt: r.removedAt?.toISOString() ?? null,
          removalRequestedAt: r.removalRequestedAt?.toISOString() ?? null,
        })),
      };
    });
  }
  async pending(c: RuntimeContext, key: string, id: string) {
    return this.db.$transaction(async (tx) => {
      const p = await this.project(tx, c, key, true);
      if (!p) return null;
      return tx.artworkUpload.findFirst({
        where: {
          id,
          organizationId: c.organizationId,
          projectId: p.id,
          membershipId: c.membershipId,
          cancelledAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, objectPath: true, sizeBytes: true, fileName: true, mimeType: true },
      });
    });
  }
  async mutate(c: RuntimeContext, key: string, input: ArtworkCommand): Promise<ArtworkMutation> {
    return this.db.$transaction(
      async (tx) => {
        const p = await this.project(tx, c, key, true);
        if (!p) return { kind: "UNAVAILABLE" };
        await tx.$queryRaw`SELECT id FROM "Project" WHERE id=${p.id} AND "organizationId"=${c.organizationId} FOR UPDATE`;
        const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
        const replay = await tx.auditEvent.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: c.organizationId,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });
        if (replay) {
          const v = replay.payload as {
            fingerprint?: string;
            projectId: string;
            versionId: string;
            path?: string;
          };
          return v.projectId === p.id &&
            replay.actorMembershipId === c.membershipId &&
            replay.eventType === `ARTWORK_${input.operation.toUpperCase()}` &&
            v.fingerprint === fingerprint
            ? { kind: "SAVED", versionId: v.versionId, ...(v.path ? { path: v.path } : {}) }
            : { kind: "CONFLICT" };
        }
        const id = input.versionId ?? randomUUID();
        let path: string | undefined;
        let previousApprovedVersionId: string | null = null;
        if (input.operation === "prepare") {
          path = `org/${c.organizationId}/orders/${p.id}/${id}/${safeFileName(input.fileName)}`;
          await tx.artworkUpload.create({
            data: {
              id,
              organizationId: c.organizationId,
              projectId: p.id,
              membershipId: c.membershipId,
              fileName: input.fileName!,
              mimeType: input.mimeType!,
              sizeBytes: input.sizeBytes!,
              objectPath: path,
              expiresAt: new Date(Date.now() + 7200000),
            },
          });
        } else if (input.operation === "link" || input.operation === "complete") {
          let metadata = {
            fileName: input.fileName!,
            mimeType: null as string | null,
            sizeBytes: null as number | null,
            objectPath: null as string | null,
            externalUrl: input.externalUrl ?? null,
          };
          if (input.operation === "complete") {
            const u = await tx.artworkUpload.findFirst({
              where: {
                id,
                organizationId: c.organizationId,
                projectId: p.id,
                membershipId: c.membershipId,
                cancelledAt: null,
                recordedAt: null,
                expiresAt: { gt: new Date() },
              },
            });
            if (!u || u.objectPath !== input.verifiedPath) return { kind: "UNAVAILABLE" };
            metadata = {
              fileName: u.fileName,
              mimeType: u.mimeType,
              sizeBytes: u.sizeBytes,
              objectPath: u.objectPath,
              externalUrl: null,
            };
            await tx.artworkUpload.update({ where: { id }, data: { recordedAt: new Date() } });
          }
          const last = await tx.artworkVersion.aggregate({
            where: { organizationId: c.organizationId, projectId: p.id },
            _max: { versionNumber: true },
          });
          await tx.artworkVersion.create({
            data: {
              id,
              organizationId: c.organizationId,
              projectId: p.id,
              versionNumber: (last._max.versionNumber ?? 0) + 1,
              uploadedBy: c.membershipId,
              ...metadata,
            },
          });
        } else if (input.operation === "cancel") {
          const u = await tx.artworkUpload.updateMany({
            where: {
              id,
              organizationId: c.organizationId,
              projectId: p.id,
              membershipId: c.membershipId,
              recordedAt: null,
            },
            data: { cancelledAt: new Date() },
          });
          if (!u.count) return { kind: "UNAVAILABLE" };
        } else {
          const v = await tx.artworkVersion.findFirst({
            where: { id, organizationId: c.organizationId, projectId: p.id },
          });
          if (!v) return { kind: "UNAVAILABLE" };
          if (input.operation === "approve") {
            if (v.removalRequestedAt || v.removedAt) return { kind: "UNAVAILABLE" };
            previousApprovedVersionId =
              (
                await tx.artworkVersion.findFirst({
                  where: { organizationId: c.organizationId, projectId: p.id, approved: true },
                  select: { id: true },
                })
              )?.id ?? null;
            await tx.artworkVersion.updateMany({
              where: { organizationId: c.organizationId, projectId: p.id, approved: true },
              data: { approved: false },
            });
            await tx.artworkVersion.update({
              where: { id },
              data: { approved: true, approvedBy: c.membershipId, approvedAt: new Date() },
            });
          } else if (input.operation === "unapprove") {
            if (!v.approved) return { kind: "CONFLICT" };
            await tx.artworkVersion.update({ where: { id }, data: { approved: false } });
          } else {
            if (c.role !== "ORGANIZATION_ADMIN" || !v.objectPath) return { kind: "UNAVAILABLE" };
            if (v.approved) return { kind: "APPROVED" };
            path = v.objectPath;
            if (input.operation === "removed" && !v.removalRequestedAt) return { kind: "CONFLICT" };
            await tx.artworkVersion.update({
              where: { id },
              data:
                input.operation === "remove"
                  ? { removalRequestedAt: v.removalRequestedAt ?? new Date() }
                  : { removedAt: new Date() },
            });
          }
        }
        await tx.auditEvent.create({
          data: {
            id: randomUUID(),
            organizationId: c.organizationId,
            actorMembershipId: c.membershipId,
            eventType: `ARTWORK_${input.operation.toUpperCase()}`,
            requestId: c.requestId,
            idempotencyKey: input.idempotencyKey,
            payload: {
              projectId: p.id,
              versionId: id,
              fingerprint,
              ...(input.operation === "approve"
                ? { previousApprovedVersionId, approvedVersionId: id }
                : {}),
              ...(path ? { path } : {}),
              ...(input.reason ? { reason: input.reason } : {}),
            },
            result: "SAVED",
          },
        });
        return { kind: "SAVED", versionId: id, ...(path ? { path } : {}) };
      },
      { timeout: 10000 },
    );
  }
}
