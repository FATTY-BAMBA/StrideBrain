import type { WorkspaceAccountRecord } from "@/repositories/ports/workspace-account-repository";
import { isCapability } from "@/modules/runtime-context/capabilities";
import type {
  Capability,
  CapabilityGrantEffect,
  ProjectAssignmentGrant,
  Role,
} from "@/modules/runtime-context/contracts";
import type {
  CreateDemoSessionRecord,
  DemoSessionRepositoryPort,
  IssuableMembershipRecord,
  ResolvedDemoSessionRecord,
} from "@/modules/runtime-context/session-repository";

type PrismaGrantRow = {
  organizationId: string;
  capability: string;
  effect: string;
};

type PrismaAssignmentRow = {
  organizationId: string;
  projectId: string;
  canReadActuals: boolean;
  canCreateAction: boolean;
};

type PrismaResolvedSessionRow = {
  id: string;
  organizationId: string;
  membershipId: string;
  tokenHash: string;
  preferredLocale: string;
  issuedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  organization: {
    dataClassification: ResolvedDemoSessionRecord["organizationDataClassification"];
    primaryLocale: string;
    nameEn: string;
    nameZhTw: string;
    areaDisplayUnit: string;
  };
  membership: {
    id: string;
    organizationId: string;
    active: boolean;
    role: Role;
    person: {
      id: string;
      organizationId: string;
      active: boolean;
      nameEn: string;
      nameZhTw: string;
    };
    capabilityGrants: PrismaGrantRow[];
    assignments: PrismaAssignmentRow[];
  };
};

type PrismaIssuableMembershipRow = {
  id: string;
  organizationId: string;
  active: boolean;
  organization: {
    dataClassification: IssuableMembershipRecord["organizationDataClassification"];
  };
  person: {
    id: string;
    organizationId: string;
    active: boolean;
  };
};

export type PrismaDemoSessionDatabase = {
  $queryRaw<T>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  demoSession: {
    findUnique(args: unknown): Promise<PrismaResolvedSessionRow | null>;
    create(args: unknown): Promise<unknown>;
    updateMany(args: unknown): Promise<{ count: number }>;
  };
  membership: {
    findUnique(args: unknown): Promise<PrismaIssuableMembershipRow | null>;
  };
};

function isGrantEffect(value: string): value is CapabilityGrantEffect {
  return value === "ALLOW" || value === "DENY";
}

function validGrants(
  rows: readonly PrismaGrantRow[],
  organizationId: string,
): ReadonlyArray<{
  capability: Capability;
  effect: CapabilityGrantEffect;
}> | null {
  const result: Array<{
    capability: Capability;
    effect: CapabilityGrantEffect;
  }> = [];

  for (const row of rows) {
    if (row.organizationId !== organizationId) return null;
    if (!isCapability(row.capability) || !isGrantEffect(row.effect)) return null;
    result.push({ capability: row.capability, effect: row.effect });
  }
  return result;
}

function validAssignments(
  rows: readonly PrismaAssignmentRow[],
  organizationId: string,
): ProjectAssignmentGrant[] | null {
  if (rows.some((row) => row.organizationId !== organizationId)) return null;
  return rows.map((row) => ({
    projectId: row.projectId,
    canReadActuals: row.canReadActuals,
    canCreateAction: row.canCreateAction,
  }));
}

export class PrismaDemoSessionRepository implements DemoSessionRepositoryPort {
  private workspaceIdentity: {
    account: WorkspaceAccountRecord;
    organization: { id: string; areaDisplayUnit: string };
  } | null = null;
  constructor(private readonly database: PrismaDemoSessionDatabase) {}
  getWorkspaceIdentity() {
    return this.workspaceIdentity;
  }

  async findByTokenHash(tokenHash: string): Promise<ResolvedDemoSessionRecord | null> {
    this.workspaceIdentity = null;
    const [row] = await this.database.$queryRaw<PrismaResolvedSessionRow[]>`
      SELECT s.id, s."organizationId", s."membershipId", s."tokenHash", s."preferredLocale",
        s."issuedAt", s."expiresAt", s."revokedAt",
        jsonb_build_object('dataClassification',o."dataClassification",'primaryLocale',o."primaryLocale",
          'nameEn',o."nameEn",'nameZhTw',o."nameZhTw",'areaDisplayUnit',o."areaDisplayUnit") AS organization,
        jsonb_build_object('id',m.id,'organizationId',m."organizationId",'active',m.active,'role',m.role,
          'person',jsonb_build_object('id',p.id,'organizationId',p."organizationId",'active',p.active,
            'nameEn',p."nameEn",'nameZhTw',p."nameZhTw"),
          'capabilityGrants',COALESCE((SELECT jsonb_agg(jsonb_build_object(
            'organizationId',g."organizationId",'capability',g.capability,'effect',g.effect))
            FROM "MembershipCapabilityGrant" g WHERE g."membershipId"=m.id),'[]'::jsonb),
          'assignments',COALESCE((SELECT jsonb_agg(jsonb_build_object(
            'organizationId',a."organizationId",'projectId',a."projectId",'canReadActuals',a."canReadActuals",'canCreateAction',a."canCreateAction"))
            FROM "ProjectAssignment" a WHERE a."membershipId"=m.id),'[]'::jsonb)) AS membership
      FROM "DemoSession" s
      JOIN "Organization" o ON o.id=s."organizationId"
      JOIN "Membership" m ON m.id=s."membershipId" AND m."organizationId"=s."organizationId"
      JOIN "Person" p ON p.id=m."personId" AND p."organizationId"=m."organizationId"
      WHERE s."tokenHash"=${tokenHash}
    `;

    if (!row) return null;
    if (row.membershipId !== row.membership.id) return null;
    if (row.organizationId !== row.membership.organizationId) return null;
    if (row.organizationId !== row.membership.person.organizationId) return null;

    const grants = validGrants(row.membership.capabilityGrants, row.organizationId);
    const projectAssignments = validAssignments(row.membership.assignments, row.organizationId);
    if (!grants || !projectAssignments) return null;

    if (row.membership.active && row.membership.person.active) {
      this.workspaceIdentity = {
        account: {
          organizationId: row.organizationId,
          membershipId: row.membership.id,
          personId: row.membership.person.id,
          person: {
            nameEn: row.membership.person.nameEn,
            nameZhTw: row.membership.person.nameZhTw,
          },
          organization: { nameEn: row.organization.nameEn, nameZhTw: row.organization.nameZhTw },
        },
        organization: { id: row.organizationId, areaDisplayUnit: row.organization.areaDisplayUnit },
      };
    }

    return {
      sessionId: row.id,
      tokenHash: row.tokenHash,
      organizationId: row.organizationId,
      organizationDataClassification: row.organization.dataClassification,
      organizationPrimaryLocale: row.organization.primaryLocale,
      membershipId: row.membership.id,
      membershipActive: row.membership.active,
      role: row.membership.role,
      personId: row.membership.person.id,
      personActive: row.membership.person.active,
      preferredLocale: row.preferredLocale,
      issuedAt: row.issuedAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      grants,
      assignments: projectAssignments,
    };
  }

  async getIssuableMembership(membershipId: string): Promise<IssuableMembershipRecord | null> {
    const row = await this.database.membership.findUnique({
      where: { id: membershipId },
      select: {
        id: true,
        organizationId: true,
        active: true,
        organization: { select: { dataClassification: true } },
        person: {
          select: { id: true, organizationId: true, active: true },
        },
      },
    });
    if (!row) return null;
    if (row.organizationId !== row.person.organizationId) return null;

    return {
      organizationId: row.organizationId,
      organizationDataClassification: row.organization.dataClassification,
      membershipId: row.id,
      membershipActive: row.active,
      personId: row.person.id,
      personActive: row.person.active,
    };
  }

  async createSession(input: CreateDemoSessionRecord): Promise<void> {
    await this.database.demoSession.create({
      data: {
        id: input.sessionId,
        organizationId: input.organizationId,
        membershipId: input.membershipId,
        tokenHash: input.tokenHash,
        preferredLocale: input.preferredLocale,
        issuedAt: input.issuedAt,
        expiresAt: input.expiresAt,
      },
    });
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<boolean> {
    const result = await this.database.demoSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt },
    });
    return result.count === 1;
  }
}
