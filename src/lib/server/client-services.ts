import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import "server-only";
import { GetClientJobs } from "@/modules/clients/application/get-client-jobs";
import { PrismaClientJobsRepository } from "@/repositories/prisma/prisma-client-jobs-repository";
import { getFirmPrismaClient } from "./prisma";
import {
  GetClient,
  ListClients,
  UpdateClient,
} from "@/modules/clients/application/client-services";
import { PrismaClientRepository } from "@/repositories/prisma/prisma-client-repository";

export function createClientServices(context: RuntimeContext) {
  const clients = new PrismaClientRepository(getFirmPrismaClient(context));
  return {
    list: new ListClients(clients),
    jobs: new GetClientJobs(new PrismaClientJobsRepository(getFirmPrismaClient(context))),
    get: new GetClient(clients),
    update: new UpdateClient(clients),
  };
}
