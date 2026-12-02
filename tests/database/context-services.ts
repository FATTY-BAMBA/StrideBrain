import { vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantConfig } from "@/modules/assistant/infrastructure/config";
/** Compatibility for older integration fixtures: bind the real composition root
 * to the RuntimeContext passed to its first operation. No database or policy mock. */
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { createHomeDeskService as realcreateHomeDeskService } from "@/lib/server/home-desk-services";
import { createProjectListService as realcreateProjectListService } from "@/lib/server/project-workspace-services";
import { createProjectWorkspaceService as realcreateProjectWorkspaceService } from "@/lib/server/project-workspace-services";
import { createPeopleServices as realcreatePeopleServices } from "@/lib/server/people-services";
import { createInternalReviewServices as realcreateInternalReviewServices } from "@/lib/server/internal-review-services";
import { createPriceListService as realcreatePriceListService } from "@/lib/server/price-list-services";
import { createAssistantServices as realcreateAssistantServices } from "@/lib/server/assistant-services";
import { createAssistantControlServices as realcreateAssistantControlServices } from "@/lib/server/assistant-services";
import { createFirmListServices as realcreateFirmListServices } from "@/lib/server/firm-list-services";
import { createJobDraftService as realcreateJobDraftService } from "@/lib/server/job-draft-services";
import { createComparisonServices as realcreateComparisonServices } from "@/lib/server/comparison-services";
import { createQuoteDraftServices as realcreateQuoteDraftServices } from "@/lib/server/quote-draft-services";
import { createProjectWriteServices as realcreateProjectWriteServices } from "@/lib/server/project-write-services";
import { createClientServices as realcreateClientServices } from "@/lib/server/client-services";
import { createQuoteListService as realcreateQuoteListService } from "@/lib/server/quote-list-services";
import { createQuoteIssueServices as realcreateQuoteIssueServices } from "@/lib/server/quote-issue-services";

function deferred<T>(factory: (context: RuntimeContext) => T, path: PropertyKey[] = []): T {
  return new Proxy(() => {}, {
    get(_target, key) {
      if (key === "bind")
        return (_receiver: unknown, ...preset: unknown[]) =>
          (...args: unknown[]) =>
            Reflect.apply(deferred(factory, path) as (...values: unknown[]) => unknown, undefined, [
              ...preset,
              ...args,
            ]);
      if (!path.length && key === "config") return assistantConfig(process.env);
      return deferred(factory, [...path, key]);
    },
    apply(_target, _this, args) {
      const context = args[0] as RuntimeContext;
      if (!context?.organizationId) throw new Error("TEST_SERVICE_CONTEXT_REQUIRED");
      let target: unknown = factory(context);
      for (const key of path.slice(0, -1)) target = Reflect.get(target as object, key);
      const method = Reflect.get(target as object, path.at(-1)!);
      return Reflect.apply(method, target, args);
    },
  }) as T;
}
export const createHomeDeskService = (): ReturnType<typeof realcreateHomeDeskService> =>
  deferred((context) => realcreateHomeDeskService(context));
export const createProjectListService = (): ReturnType<typeof realcreateProjectListService> =>
  deferred((context) => realcreateProjectListService(context));
export const createProjectWorkspaceService = (): ReturnType<
  typeof realcreateProjectWorkspaceService
> => deferred((context) => realcreateProjectWorkspaceService(context));
export const createPeopleServices = (): ReturnType<typeof realcreatePeopleServices> =>
  deferred((context) => realcreatePeopleServices(context));
export const createInternalReviewServices = (
  options?: Parameters<typeof realcreateInternalReviewServices>[1],
): ReturnType<typeof realcreateInternalReviewServices> =>
  deferred((context) => realcreateInternalReviewServices(context, options));
export const createPriceListService = (): ReturnType<typeof realcreatePriceListService> =>
  deferred((context) => realcreatePriceListService(context));
export const createAssistantServices = (): ReturnType<typeof realcreateAssistantServices> =>
  deferred((context) => realcreateAssistantServices(context));
export const createAssistantControlServices = (): ReturnType<
  typeof realcreateAssistantControlServices
> => deferred((context) => realcreateAssistantControlServices(context));
export const createFirmListServices = (): ReturnType<typeof realcreateFirmListServices> =>
  deferred((context) => realcreateFirmListServices(context));
export const createJobDraftService = (): ReturnType<typeof realcreateJobDraftService> =>
  deferred((context) => realcreateJobDraftService(context));
export const createComparisonServices = (): ReturnType<typeof realcreateComparisonServices> =>
  deferred((context) => realcreateComparisonServices(context));
export const createQuoteDraftServices = (): ReturnType<typeof realcreateQuoteDraftServices> =>
  deferred((context) => realcreateQuoteDraftServices(context));
export const createProjectWriteServices = (): ReturnType<typeof realcreateProjectWriteServices> =>
  deferred((context) => realcreateProjectWriteServices(context));
export const createClientServices = (): ReturnType<typeof realcreateClientServices> =>
  deferred((context) => realcreateClientServices(context));
export const createQuoteListService = (): ReturnType<typeof realcreateQuoteListService> =>
  deferred((context) => realcreateQuoteListService(context));
export const createQuoteIssueServices = (): ReturnType<typeof realcreateQuoteIssueServices> =>
  deferred((context) => realcreateQuoteIssueServices(context));
