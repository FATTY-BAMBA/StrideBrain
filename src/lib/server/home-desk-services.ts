import { GetHomeComparisons } from "@/modules/home-intelligence/application/get-home-comparisons";
import { PrismaHomeComparisonBatchRepository } from "@/repositories/prisma/prisma-home-comparison-batch-repository";
import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, runFirmReads } from "./prisma";
import { createComparisonServices } from "./comparison-services";
import { GetHomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";

export function createHomeDeskService(context: RuntimeContext, useRequestRecords = true) {
  return new GetHomeDesk(
    new PrismaHomeDeskRepository(
      getFirmPrismaClient(context),
      useRequestRecords ? requestReads(context) : undefined,
    ),
    createComparisonServices(context).getHomeComparison,
    undefined,
    undefined,
    undefined,
    { run: runFirmReads },
    new GetHomeComparisons(new PrismaHomeComparisonBatchRepository(getFirmPrismaClient(context))),
  );
}
