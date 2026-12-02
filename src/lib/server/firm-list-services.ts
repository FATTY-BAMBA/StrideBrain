import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import "server-only";
import { getFirmPrismaClient } from "./prisma";
import {
  GetFirmListSettings,
  ChangeFirmList,
} from "@/modules/firm-lists/application/manage-firm-lists";
import { PrismaFirmListsRepository } from "@/repositories/prisma/prisma-firm-lists-repository";
import { PrismaFirmListsWriteRepository } from "@/repositories/prisma/prisma-firm-lists-write-repository";
export function createFirmListServices(context: RuntimeContext) {
  return {
    get: new GetFirmListSettings(new PrismaFirmListsRepository(getFirmPrismaClient(context), true)),
    change: new ChangeFirmList(new PrismaFirmListsWriteRepository(getFirmPrismaClient(context))),
  };
}
