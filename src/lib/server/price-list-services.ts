import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import "server-only";
import { getFirmPrismaClient } from "./prisma";
import { ReadPriceList } from "@/modules/price-list/application/read-price-list";
import { PrismaPriceListRepository } from "@/repositories/prisma/prisma-price-list-repository";
export function createPriceListService(context: RuntimeContext) {
  return new ReadPriceList(new PrismaPriceListRepository(getFirmPrismaClient(context)));
}
