import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, runFirmReads } from "./prisma";
import { createComparisonServices } from "./comparison-services";
import { GetHomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";

export function createHomeDeskService(context: RuntimeContext) {
  return new GetHomeDesk(
    new PrismaHomeDeskRepository(getFirmPrismaClient(context)),
    createComparisonServices(context).getHomeComparison,
    undefined,
    undefined,
    undefined,
    { run: runFirmReads },
  );
}
