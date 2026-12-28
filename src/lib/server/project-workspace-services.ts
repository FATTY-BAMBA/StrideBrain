import { projectWorkspaceDatabase } from "@/repositories/prisma/project-workspace-database";
import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, readLoader, runFirmReads } from "@/lib/server/prisma";
import { createInternalReviewServices } from "@/lib/server/internal-review-services";
import { GetProjectWorkspace } from "@/modules/projects/application/get-project-workspace";
import { ListAuthorizedProjects } from "@/modules/projects/application/list-authorized-projects";
import {
  PrismaProjectListRepository,
  type PrismaProjectListReader,
} from "@/repositories/prisma/prisma-project-list-repository";
import {
  PrismaProjectRepository,
  type PrismaProjectReader,
} from "@/repositories/prisma/prisma-project-repository";
import {
  PrismaProjectWorkspaceRepository,
  type PrismaProjectWorkspaceDatabase,
} from "@/repositories/prisma/prisma-project-workspace-repository";

type ProjectWorkspaceDatabase = PrismaProjectReader & PrismaProjectWorkspaceDatabase;

export function createProjectListService(context: RuntimeContext): ListAuthorizedProjects {
  return readLoader(
    context,
    new ListAuthorizedProjects(
      new PrismaProjectListRepository(
        getFirmPrismaClient(context) as unknown as PrismaProjectListReader,
      ),
    ),
  );
}

/** Creates the Stage 3 project workspace use case from server-only adapters. */
export function createProjectWorkspaceService(
  context: RuntimeContext,
  mode: boolean | "overview" = true,
  useRequestRecords = true,
): Pick<GetProjectWorkspace, "execute"> {
  const database = getFirmPrismaClient(context) as unknown as ProjectWorkspaceDatabase;
  const reads = new GetProjectWorkspace(
    new PrismaProjectRepository(database, useRequestRecords ? requestReads(context) : undefined),
    new PrismaProjectWorkspaceRepository(
      projectWorkspaceDatabase(
        getFirmPrismaClient(context),
        mode === "overview" ? context : undefined,
      ),
    ),
    undefined,
    undefined,
    undefined,
    { run: runFirmReads },
  );
  return {
    async execute(actor, projectKey) {
      const result = await reads.execute(actor, projectKey);
      if (
        result.kind !== "AVAILABLE" ||
        !mode ||
        (result.workspace.project.template && !result.workspace.project.template.comparisonType)
      )
        return result;
      // Internal review keeps its existing explicit transaction and lock boundary.
      const actions = await createInternalReviewServices(actor).listProjectActions(
        actor,
        projectKey,
        actor.locale,
      );
      return {
        ...result,
        workspace: {
          ...result.workspace,
          openActions:
            actions.kind === "AVAILABLE"
              ? actions.actions.map((action) => ({
                  actionKey: action.businessKey,
                  title: action.title,
                  status: action.status,
                  dueDate: action.dueDate ?? undefined,
                }))
              : [],
        },
      };
    },
  };
}
