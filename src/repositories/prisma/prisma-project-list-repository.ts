import { Prisma, type PrismaClient } from "../../../.generated/prisma/client";
import { finishedTemplate, fieldLabel } from "@/modules/trade-templates/domain/template";
import { stageGroup } from "@/modules/projects/domain/stage-groups";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  ProjectListRecord,
  ProjectListRepositoryPort,
} from "@/repositories/ports/project-list-repository";

export type PrismaProjectListReader = {
  project: {
    findMany(args: {
      where: {
        organizationId: string;
        deletedAt: null;
        id?: { in: string[] };
      };
      orderBy: [{ status: "asc" }, { businessKey: "asc" }];
      select: {
        id: true;
        organizationId: true;
        businessKey: true;
        nameEn: true;
        nameZhTw: true;
        status: true;
        stage: true;
        aiExcluded: true;
      };
    }): Promise<ProjectListRecord[]>;
  };
};

export class PrismaProjectListRepository implements ProjectListRepositoryPort {
  constructor(private readonly database: PrismaProjectListReader) {}

  async listReadableProjects(context: RuntimeContext): Promise<readonly ProjectListRecord[]> {
    if (!context.capabilities.has("project:read")) return [];
    const organizationWide = context.role === "ORGANIZATION_ADMIN";
    const assignedIds = [...(context.assignedProjectIds ?? [])];
    if (!organizationWide && assignedIds.length === 0) return [];

    if (context.firmLists?.tradeTemplate) {
      const scope = organizationWide
        ? Prisma.sql`true`
        : Prisma.sql`p.id IN (${Prisma.join(assignedIds)})`;
      const rows = await (this.database as unknown as PrismaClient).$queryRaw<
        Array<ProjectListRecord & { templateSnapshot: unknown }>
      >(
        Prisma.sql`SELECT p.id,p."organizationId",p."businessKey",p."nameEn",p."nameZhTw",p.status,p.stage,p."aiExcluded",p."templateSnapshot" FROM "Project" p WHERE p."organizationId"=${context.organizationId} AND p."deletedAt" IS NULL AND ${scope} ORDER BY p.status,p."businessKey"`,
      );
      return rows.map(({ templateSnapshot, ...row }) => {
        const template = finishedTemplate(
            context.firmLists!.tradeTemplate!,
            templateSnapshot,
            row.status,
            row.stage,
          ),
          label = template.stages.find((s) => s.key === stageGroup(row.stage).key);
        return { ...row, ...(label ? { stageLabel: fieldLabel(label, context.locale) } : {}) };
      });
    }
    // Match the existing workspace read boundary before fetching names. The
    // application also applies AuthorizationService before creating any DTO.
    return this.database.project.findMany({
      where: {
        organizationId: context.organizationId,
        deletedAt: null,
        ...(organizationWide ? {} : { id: { in: assignedIds } }),
      },
      orderBy: [{ status: "asc" }, { businessKey: "asc" }],
      select: {
        id: true,
        organizationId: true,
        businessKey: true,
        nameEn: true,
        nameZhTw: true,
        status: true,
        stage: true,
        aiExcluded: true,
      },
    });
  }
}
