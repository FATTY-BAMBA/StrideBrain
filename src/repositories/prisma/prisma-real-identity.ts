import type { WorkspaceAccountRecord } from "@/repositories/ports/workspace-account-repository";
import { getServerEnvironment } from "@/lib/env/server-env";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../../.generated/prisma/client";
import { resolveCapabilities, isCapability } from "@/modules/runtime-context/capabilities";
import type {
  Capability,
  CapabilityGrantEffect,
  Role,
  RuntimeContext,
} from "@/modules/runtime-context/contracts";
import type {
  RealIdentityRepositoryPort,
  VerifiedSession,
} from "@/repositories/ports/real-identity";

type IdentityMember = {
  id: string;
  organizationId: string;
  personId: string;
  role: Role;
  active: boolean;
  invitationStatus: string;
  linkedToFirm: boolean;
  organization: {
    id: string;
    nameEn: string;
    nameZhTw: string;
    primaryLocale: string;
    areaDisplayUnit: string;
    dataClassification: RuntimeContext["dataMode"];
  };
  person: { id: string; organizationId: string; active: boolean; nameEn: string; nameZhTw: string };
  assignments: {
    organizationId: string;
    projectId: string;
    canReadActuals: boolean;
    canCreateAction: boolean;
  }[];
  capabilityGrants: { organizationId: string; capability: string; effect: CapabilityGrantEffect }[];
};
type IdentityState = {
  choices: IdentityMember[];
  context: RuntimeContext | null;
  workspaceIdentity: {
    account: WorkspaceAccountRecord;
    organization: { id: string; areaDisplayUnit: string };
  } | null;
};

export class PrismaRealIdentity implements RealIdentityRepositoryPort {
  constructor(
    private readonly db: PrismaClient,
    private readonly dataMode = getServerEnvironment().dataMode,
  ) {}
  async choices(userId: string) {
    return this.db.membership.findMany({
      where: {
        organization: { dataClassification: this.dataMode },
        active: true,
        invitationStatus: "JOINED",
        person: { active: true, identityLinks: { some: { authUserId: userId } } },
      },
      include: { organization: true },
      orderBy: { id: "asc" },
    });
  }
  async resolve(session: VerifiedSession): Promise<RuntimeContext | null> {
    return (await this.loadIdentity(session)).context;
  }
  /** One request snapshot. Nothing is retained on the repository instance. */
  async loadIdentity(session: VerifiedSession): Promise<IdentityState> {
    const [record] = await this.db.$queryRaw<
      { live: boolean; selectedMembershipId: string | null; choices: IdentityMember[] }[]
    >`
      WITH current_session AS (SELECT "userId", "expiresAt", "selectedMembershipId" FROM "AuthSession" WHERE id=${session.id})
      SELECT COALESCE((SELECT "userId"=${session.userId} AND "expiresAt">${new Date()} FROM current_session),false) AS live,
        (SELECT "selectedMembershipId" FROM current_session) AS "selectedMembershipId",
        COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'id',m.id,'organizationId',m."organizationId",'personId',m."personId",'role',m.role,'active',m.active,'invitationStatus',m."invitationStatus",
          'organization',jsonb_build_object('id',o.id,'nameEn',o."nameEn",'nameZhTw',o."nameZhTw",'primaryLocale',o."primaryLocale",'areaDisplayUnit',o."areaDisplayUnit",'dataClassification',o."dataClassification"),
          'linkedToFirm',EXISTS (SELECT 1 FROM "IdentityLink" l WHERE l."personId"=p.id AND l."authUserId"=${session.userId} AND l."organizationId"=m."organizationId"),
          'person',jsonb_build_object('id',p.id,'organizationId',p."organizationId",'active',p.active,'nameEn',p."nameEn",'nameZhTw',p."nameZhTw"),
          'capabilityGrants',COALESCE((SELECT jsonb_agg(jsonb_build_object('organizationId',g."organizationId",'capability',g.capability,'effect',g.effect)) FROM "MembershipCapabilityGrant" g WHERE g."membershipId"=m.id),'[]'::jsonb),
          'assignments',COALESCE((SELECT jsonb_agg(jsonb_build_object('organizationId',a."organizationId",'projectId',a."projectId",'canReadActuals',a."canReadActuals",'canCreateAction',a."canCreateAction")) FROM "ProjectAssignment" a WHERE a."membershipId"=m.id),'[]'::jsonb)
        ) ORDER BY m.id)
        FROM "Membership" m JOIN "Person" p ON p.id=m."personId"
        JOIN "Organization" o ON o.id=m."organizationId"
        WHERE m.active AND m."invitationStatus"='JOINED' AND p.active
          AND o."dataClassification"::text=${this.dataMode}
          AND EXISTS (SELECT 1 FROM "IdentityLink" l WHERE l."personId"=p.id AND l."authUserId"=${session.userId})
        ),'[]'::jsonb) AS choices
    `;
    const choices = record?.choices ?? [];
    const row = record?.selectedMembershipId
      ? choices.find((m) => m.id === record.selectedMembershipId)
      : choices.length === 1
        ? choices[0]
        : undefined;
    if (
      !record?.live ||
      !row ||
      !row.linkedToFirm ||
      row.person.organizationId !== row.organizationId
    )
      return { choices, context: null, workspaceIdentity: null };
    // The joined identity link must also belong to the selected member's firm.
    // This predicate is enforced in the identity query above, not by browser data.
    const context = this.contextFor(session, row);
    return {
      choices,
      context,
      workspaceIdentity: {
        account: {
          organizationId: row.organizationId,
          membershipId: row.id,
          personId: row.personId,
          person: { nameEn: row.person.nameEn, nameZhTw: row.person.nameZhTw },
          organization: { nameEn: row.organization.nameEn, nameZhTw: row.organization.nameZhTw },
        },
        organization: { id: row.organizationId, areaDisplayUnit: row.organization.areaDisplayUnit },
      },
    };
  }
  private contextFor(session: VerifiedSession, row: IdentityMember): RuntimeContext {
    const assignments = new Map(
      row.assignments
        .filter((a) => a.organizationId === row.organizationId)
        .map((a) => [
          a.projectId,
          {
            projectId: a.projectId,
            canReadActuals: a.canReadActuals,
            canCreateAction: a.canCreateAction,
          },
        ]),
    );
    return {
      identityKind: "real",
      sessionId: session.id,
      requestId: randomUUID(),
      userId: row.personId,
      membershipId: row.id,
      organizationId: row.organizationId,
      role: row.role,
      capabilities: resolveCapabilities(
        row.role,
        row.capabilityGrants
          .filter((g) => g.organizationId === row.organizationId && isCapability(g.capability))
          .map((g) => ({
            capability: g.capability as Capability,
            effect: g.effect,
          })),
      ),
      assignedProjectIds: new Set(assignments.keys()),
      projectAssignments: assignments,
      locale: row.organization.primaryLocale === "en" ? "en" : "zh-TW",
      dataMode: row.organization.dataClassification as RuntimeContext["dataMode"],
    };
  }
  async selectFirm(session: VerifiedSession, membershipId: string): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const current = await tx.authSession.findFirst({
        where: {
          id: session.id,
          userId: session.userId,
          expiresAt: { gt: new Date() },
          createdAt: { gt: new Date(Date.now() - 30 * 86400_000) },
          user: { emailVerified: true },
        },
      });
      const member = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organization: { dataClassification: this.dataMode },
          active: true,
          invitationStatus: "JOINED",
          person: { active: true, identityLinks: { some: { authUserId: session.userId } } },
        },
      });
      if (!current || !member) return false;
      if (current.selectedMembershipId === member.id) return true;
      await tx.authSession.update({
        where: { id: current.id },
        data: { selectedMembershipId: member.id },
      });
      await tx.auditEvent.createMany({
        data: {
          id: randomUUID(),
          organizationId: member.organizationId,
          actorMembershipId: member.id,
          eventType: "FIRM_SELECTED",
          requestId: randomUUID(),
          payload: { membershipId: member.id },
          result: "SUCCESS",
        },
      });
      return true;
    });
  }
  async acceptInvitations(userId: string) {
    await this.db.$transaction(async (tx) => {
      const user = await tx.authUser.findUnique({ where: { id: userId } });
      if (!user?.emailVerified) return;
      const people = await tx.person.findMany({
        where: {
          email: { equals: user.email, mode: "insensitive" },
          active: true,
          organization: { dataClassification: this.dataMode },
          memberships: { some: { active: true, invitationStatus: "INVITED" } },
        },
        include: { memberships: true },
      });
      for (const person of people) {
        for (const membership of person.memberships.filter(
          (m) => m.active && m.invitationStatus === "INVITED",
        )) {
          await tx.identityLink.upsert({
            where: {
              organizationId_personId: {
                organizationId: person.organizationId,
                personId: person.id,
              },
            },
            update: {},
            create: {
              id: randomUUID(),
              organizationId: person.organizationId,
              personId: person.id,
              authUserId: user.id,
            },
          });
          const linked = await tx.identityLink.findUnique({
            where: {
              organizationId_personId: {
                organizationId: person.organizationId,
                personId: person.id,
              },
            },
          });
          if (linked?.authUserId !== user.id) throw new Error("Identity link unavailable.");
          const changed = await tx.membership.updateMany({
            where: {
              id: membership.id,
              organizationId: person.organizationId,
              invitationStatus: "INVITED",
            },
            data: { invitationStatus: "JOINED", joinedAt: new Date() },
          });
          if (changed.count)
            await tx.auditEvent.createMany({
              data: {
                id: randomUUID(),
                organizationId: person.organizationId,
                actorMembershipId: membership.id,
                eventType: "INVITATION_ACCEPTED",
                requestId: randomUUID(),
                idempotencyKey: `invitation-accepted:${membership.id}`,
                payload: { membershipId: membership.id },
                result: "SUCCESS",
              },
            });
        }
      }
    });
  }
  async eligible(email: string) {
    return Boolean(
      await this.db.person.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          organization: { dataClassification: this.dataMode },
          memberships: { some: { invitationStatus: { in: ["INVITED", "JOINED"] } } },
        },
        select: { id: true },
      }),
    );
  }
}
