import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { GetProjectList } from "@/modules/projects/application/get-project-list";
import { PrismaPagedProjectsRepository } from "@/repositories/prisma/prisma-paged-projects-repository";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { getFirmPrismaClient, runFirmReads } from "./prisma";
export function createPagedProjectListService(context: RuntimeContext) {
  const database = getFirmPrismaClient(context);
  return new GetProjectList(
    new PrismaPagedProjectsRepository(database),
    new PrismaHomeDeskRepository(database),
    { run: runFirmReads },
  );
}
