import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import "server-only";
import { getFirmPrismaClient } from "./prisma";
import { ListQuotes } from "@/modules/quotes/application/list-quotes";
import { PrismaQuoteListRepository } from "@/repositories/prisma/prisma-quote-list-repository";
export const createQuoteListService = (context: RuntimeContext) =>
  new ListQuotes(new PrismaQuoteListRepository(getFirmPrismaClient(context)));
