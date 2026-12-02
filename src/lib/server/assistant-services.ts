import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { createPriceListService } from "./price-list-services";
import "server-only";
import { getFirmPrismaClient, readLoader } from "./prisma";
import {
  createProjectListService,
  createProjectWorkspaceService,
} from "./project-workspace-services";
import { createComparisonServices } from "./comparison-services";
import { createHomeDeskService } from "./home-desk-services";
import { GetQuoteIssue } from "@/modules/quote-issue/application/issue-services";
import { PrismaQuoteIssueRepository } from "@/repositories/prisma/prisma-quote-issue-repository";
import { PrismaQuoteDraftRepository } from "@/repositories/prisma/prisma-quote-draft-repository";
import { GetQuotedHistory } from "@/modules/quote-draft/application/get-quoted-history";
import { PrismaAssistantRepository } from "@/repositories/prisma/prisma-assistant-repository";
import { AssistantReadTools } from "@/modules/assistant/application/read-tools";
import { AskAssistant } from "@/modules/assistant/application/ask-assistant";
import { SetAssistantControl } from "@/modules/assistant/application/controls";
import { assistantConfig } from "@/modules/assistant/infrastructure/config";
import { GeminiAssistantModel } from "@/modules/assistant/infrastructure/gemini-model";
export function createAssistantServices(context: RuntimeContext) {
  const db = getFirmPrismaClient(context),
    repository = new PrismaAssistantRepository(db),
    config = assistantConfig(process.env);
  const tools = new AssistantReadTools(
    {
      projects: createProjectListService(context),
      workspace: createProjectWorkspaceService(context, false, false),
      quote: new GetQuoteIssue(new PrismaQuoteIssueRepository(db)),
      comparison: createComparisonServices(context).getHomeComparison,
      history: new GetQuotedHistory(new PrismaQuoteDraftRepository(db)),
      home: createHomeDeskService(context, false),
      prices: createPriceListService(context),
    },
    repository,
  );
  const readTools = readLoader(context, tools, ["execute", "resolveSubjects", "canSend"]);
  // Quote readers own explicit transactions. Do not nest them in a read unit.
  const toolBoundary = new Proxy(readTools, {
    get(target, key) {
      if (key === "execute")
        return (actor: RuntimeContext, call: Parameters<typeof tools.execute>[1]) =>
          [
            "get_quote_status",
            "get_comparison_category_price_ranges",
            "list_awaiting_client",
            "get_closed_job_lessons",
            "get_price_list_item_last_prices",
          ].includes(call.name)
            ? tools.execute(actor, call)
            : target.execute(actor, call);
      return Reflect.get(target, key);
    },
  });
  const model =
    process.env.STRIDEBRAIN_GEMINI_API_KEY && config.enabled
      ? new GeminiAssistantModel(process.env.STRIDEBRAIN_GEMINI_API_KEY, config.model)
      : null;
  return {
    config,
    repository,
    tools: toolBoundary,
    ask: new AskAssistant(model, config, repository, toolBoundary),
    control: new SetAssistantControl(repository),
  };
}

export function createAssistantControlServices(context: RuntimeContext) {
  const repository = new PrismaAssistantRepository(
    getFirmPrismaClient(context),
    requestReads(context),
  );
  return { repository, control: new SetAssistantControl(repository) };
}
