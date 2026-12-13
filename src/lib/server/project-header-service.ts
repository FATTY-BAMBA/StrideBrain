import { GetProjectHeader } from "@/modules/projects/application/get-project-header";
import { PrismaProjectHeaderRepository } from "@/repositories/prisma/prisma-project-header-repository";
import {
  PrismaProjectRepository,
  type PrismaProjectReader,
} from "@/repositories/prisma/prisma-project-repository";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, runFirmReads } from "./prisma";
import { requestReads } from "./request-reads";
export function readProjectHeader(context: RuntimeContext, key: string) {
  return runFirmReads(context, () => {
    const db = getFirmPrismaClient(context);
    return new GetProjectHeader(
      new PrismaProjectRepository(db as unknown as PrismaProjectReader, requestReads(context)),
      new PrismaProjectHeaderRepository(db),
    ).execute(context, key);
  });
}
