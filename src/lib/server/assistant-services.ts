import { assistantSteps } from "./assistant-steps";
import { PrismaQuoteIssueSession } from "@/repositories/prisma/prisma-quote-issue-repository";
import { PrismaQuoteDraftSession } from "@/repositories/prisma/prisma-quote-draft-repository";
import { GetHomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { ReadPriceList } from "@/modules/price-list/application/read-price-list";
import { PrismaPriceListRepository } from "@/repositories/prisma/prisma-price-list-repository";
import { ListAuthorizedProjects } from "@/modules/projects/application/list-authorized-projects";
import { PrismaProjectListRepository } from "@/repositories/prisma/prisma-project-list-repository";
import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import "server-only";
import { getFirmPrismaClient } from "./prisma";
import { createProjectWorkspaceService } from "./project-workspace-services";
import { createComparisonServices } from "./comparison-services";
import { GetQuoteIssue } from "@/modules/quote-issue/application/issue-services";
import { GetQuotedHistory } from "@/modules/quote-draft/application/get-quoted-history";
import { PrismaAssistantRepository } from "@/repositories/prisma/prisma-assistant-repository";
import { AssistantReadTools } from "@/modules/assistant/application/read-tools";
import { AskAssistant } from "@/modules/assistant/application/ask-assistant";
import { SetAssistantControl } from "@/modules/assistant/application/controls";
import { assistantConfig } from "@/modules/assistant/infrastructure/config";
import { GeminiAssistantModel } from "@/modules/assistant/infrastructure/gemini-model";
export function createAssistantServices(context: RuntimeContext) {
  const steps = assistantSteps(getFirmPrismaClient(context), context),
    db = steps.database,
    repository = new PrismaAssistantRepository(db, undefined, steps.current),
    config = assistantConfig(process.env);
  const toolsForStep = () =>
    new AssistantReadTools(
      {
        projects: new ListAuthorizedProjects(new PrismaProjectListRepository(db)),
        workspace: createProjectWorkspaceService(context, false, false),
        quote: new GetQuoteIssue({
          transaction: (work) => {
            const step = steps.current();
            if (step?.kind !== "tool" || !step.transaction)
              throw new Error("QUOTE_TOOL_TRANSACTION_REQUIRED");
            return work(
              new PrismaQuoteIssueSession(
                step.transaction,
                true,
                step.active ? step.reads : undefined,
              ),
            );
          },
        }),
        comparison: createComparisonServices(context).getHomeComparison,
        history: new GetQuotedHistory({
          transaction: (work) => {
            const step = steps.current();
            if (step?.kind !== "tool" || !step.transaction)
              throw new Error("QUOTE_TOOL_TRANSACTION_REQUIRED");
            return work(
              new PrismaQuoteDraftSession(
                step.transaction,
                true,
                step.active ? step.reads : undefined,
              ),
            );
          },
        }),
        home: new GetHomeDesk(
          new PrismaHomeDeskRepository(db, undefined, steps.current()?.transaction),
          createComparisonServices(context).getHomeComparison,
        ),
        prices: new ReadPriceList(
          new PrismaPriceListRepository(
            db,
            steps.current()?.transaction,
            steps.current()?.active ? steps.current()?.reads : undefined,
          ),
        ),
      },
      repository,
    );
  const toolBoundary: Pick<AssistantReadTools, "execute" | "resolveSubjects" | "canSend"> = {
    execute(actor, call) {
      const isolation = ["get_quote_status", "get_comparison_category_price_ranges"].includes(
        call.name,
      )
        ? "Serializable"
        : [
              "list_awaiting_client",
              "get_closed_job_lessons",
              "get_price_list_item_last_prices",
            ].includes(call.name)
          ? "RepeatableRead"
          : undefined;
      return steps.tool(
        actor,
        isolation,
        () => toolsForStep().execute(actor, call),
        call.name === "get_comparison_category_price_ranges" ? 15000 : 20000,
      );
    },
    resolveSubjects(actor, question) {
      const load = () => toolsForStep().resolveSubjects(actor, question);
      return steps.current() ? load() : steps.boundaries.read(actor, load);
    },
    canSend(actor, sources) {
      if (!sources.some((source) => source.projectKeys.length)) return Promise.resolve(true);
      const load = () => toolsForStep().canSend(actor, sources);
      return steps.current() ? load() : steps.boundaries.read(actor, load);
    },
  };
  const model =
    process.env.STRIDEBRAIN_GEMINI_API_KEY && config.enabled
      ? new GeminiAssistantModel(process.env.STRIDEBRAIN_GEMINI_API_KEY, config.model)
      : null;
  return {
    config,
    repository,
    tools: toolBoundary,
    ask: new AskAssistant(model, config, repository, toolBoundary, undefined, steps.boundaries),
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
