import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient } from "./prisma";
import { ManageTradeTemplate } from "@/modules/trade-templates/application/manage-template";
import { SaveProjectFields } from "@/modules/trade-templates/application/save-project-fields";
import { PrismaTradeTemplateRepository } from "@/repositories/prisma/prisma-trade-template-repository";
import { PrismaProjectTemplateRepository } from "@/repositories/prisma/prisma-project-template-repository";
export function tradeTemplateServices(context: RuntimeContext) {
  const database = getFirmPrismaClient(context);
  return {
    manage: new ManageTradeTemplate(new PrismaTradeTemplateRepository(database)),
    fields: new SaveProjectFields(new PrismaProjectTemplateRepository(database)),
  };
}
