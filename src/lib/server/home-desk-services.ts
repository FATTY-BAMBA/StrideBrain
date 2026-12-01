import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, readLoader } from "./prisma";
import { createComparisonServices } from "./comparison-services";
import { GetHomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";

export function createHomeDeskService(context: RuntimeContext) {
  return new GetHomeDesk(
    readLoader(context, new PrismaHomeDeskRepository(getFirmPrismaClient(context)), [
      "readHomeSettings",
      "listReadableProjects",
      "listDecisionSources",
      "listComparedProjectIds",
    ]),
    readLoader(context, createComparisonServices(context).getHomeComparison),
  );
}
