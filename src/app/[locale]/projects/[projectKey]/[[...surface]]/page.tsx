import { getCompanyWords } from "@/lib/server/company-copy";
import { artworkStorageConfigured } from "@/lib/storage/artwork-storage-configuration";
import { ArtworkPanel } from "@/components/artwork/artwork-panel";
import { artworkServices } from "@/lib/server/artwork-services";
import { artworkApproval, tradeTemplate } from "@/modules/trade-templates/domain/template";
import { ProjectFields } from "@/components/trade-templates/project-fields";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { SectionHeading } from "@/components/ui/section-heading";
import { FactsList } from "@/components/ui/facts-list";
import { designSystemCopy } from "@/modules/localization/design-system";
import { quoteDocumentCopy } from "@/modules/localization/quote-document";
import { assistantCopy } from "@/modules/localization/assistant";
import ui from "@/components/ui/ui.module.css";
import { FoundationPage } from "@/components/ui/foundation-page";
import { getCatalog } from "@/modules/localization/catalog";
import { SiteAddressForm } from "@/components/projects/site-address-form";
import { createProjectWriteServices } from "@/lib/server/project-write-services";
import { AssistantControl } from "@/components/assistant/assistant-control";
import { createAssistantControlServices } from "@/lib/server/assistant-services";
import { notFound } from "next/navigation";

import { ProjectWorkspaceOverview } from "@/components/projects/project-workspace-overview";
import { ProjectActions } from "@/components/internal-review/project-actions";
import { createProjectWorkspaceService } from "@/lib/server/project-workspace-services";
import { createInternalReviewServices } from "@/lib/server/internal-review-services";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
import { projectNavigation, type ProjectSurfaceKey } from "@/modules/navigation/project-navigation";
import { parseInternalReviewRoute } from "@/modules/internal-review-experience/route-state";

type ProjectWorkspacePageProps = {
  params: Promise<{
    locale: string;
    projectKey: string;
    surface?: string[];
  }>;
  searchParams: Promise<Readonly<Record<string, string | readonly string[] | undefined>>>;
};

function resolveSurface(segments: string[] | undefined): ProjectSurfaceKey | null {
  if (!segments?.length) return "overview";
  if (segments.length !== 1) return null;
  const item = projectNavigation.find((candidate) => candidate.segment === segments[0]);
  return item?.key ?? null;
}

export default async function ProjectWorkspacePage({
  params,
  searchParams,
}: ProjectWorkspacePageProps) {
  return withRequestTiming("/[locale]/projects/[projectKey]/[[...surface]]", "page", async () => {
    await requirePageIdentity();
    const { locale: rawLocale, projectKey, surface: surfaceSegments } = await params;
    if (!isSupportedLocale(rawLocale)) notFound();
    const words = await getCompanyWords();

    const surface = resolveSurface(surfaceSegments);
    if (!surface) notFound();

    if (surface === "actions") {
      const context = await resolveServerRuntimeContext();
      if (!context || !tradeTemplate(context.firmLists).comparisonType) notFound();
      const route = parseInternalReviewRoute(await searchParams);
      const services = context ? createInternalReviewServices(context) : null;
      const [listOutcome, receiptOutcome] =
        context && services
          ? await Promise.all([
              services.listProjectActions(context, projectKey, rawLocale),
              route.actionKey
                ? services.getReceipt(context, route.actionKey, rawLocale)
                : Promise.resolve(undefined),
            ])
          : [{ kind: "ACTION_NOT_AUTHORIZED" as const, requestId: "" }, undefined];
      const safeReceipt =
        receiptOutcome?.kind === "AVAILABLE" &&
        receiptOutcome.receipt.project.projectKey !== projectKey
          ? { kind: "ACTION_NOT_AUTHORIZED" as const, requestId: context?.requestId ?? "" }
          : receiptOutcome;
      return (
        <div className={`${ui.page} ${ui.listPage}`}>
          <ProjectActions
            locale={rawLocale}
            projectKey={projectKey}
            listOutcome={listOutcome}
            receiptOutcome={safeReceipt}
            route={route}
          />
        </div>
      );
    }

    if (surface === "overview") {
      const context = await resolveServerRuntimeContext();
      if (!context) {
        const catalog = words(getCatalog, rawLocale);
        return (
          <FoundationPage
            eyebrow={catalog["project.eyebrow"]}
            title={catalog["project.unavailableTitle"]}
            description={catalog["project.unavailableDescription"]}
          />
        );
      }
      if (context) {
        const outcome = await createProjectWorkspaceService(context, "overview").execute(
          { ...context, locale: rawLocale },
          projectKey,
        );
        if (outcome.kind === "AVAILABLE") {
          const [policy, address] = await Promise.all([
            createAssistantControlServices(context)
              .repository.jobPolicy(context, projectKey)
              .catch(() => null),
            createProjectWriteServices(context)
              .siteAddress.read(context, projectKey)
              .catch(() => null),
          ]);
          const artwork =
            outcome.workspace.project.template &&
            artworkApproval(outcome.workspace.project.template)
              ? await artworkServices(context).read({ ...context, locale: rawLocale }, projectKey)
              : null;
          return (
            <div className={`${ui.page} ${ui.listPage}`}>
              <ProjectWorkspaceOverview
                words={words}
                locale={rawLocale}
                workspace={outcome.workspace}
                nextStep={outcome.nextStep}
                canDraft={
                  outcome.workspace.permissions?.canReadQuote &&
                  context.capabilities.has("quote:draft")
                }
                editFields={
                  outcome.workspace.project?.template?.fields.some((f) => !f.binding) &&
                  context.capabilities.has("project:update") && (
                    <ProjectFields
                      locale={rawLocale}
                      projectKey={projectKey}
                      template={outcome.workspace.project.template}
                      values={outcome.workspace.project.templateEditValues ?? {}}
                    />
                  )
                }
              />
              {artwork && (
                <ArtworkPanel
                  view={artwork}
                  timezone={context.firmLists?.timezone ?? "Asia/Taipei"}
                  locale={rawLocale}
                  maxBytes={artworkServices(context).maxBytes}
                  storageConfigured={artworkStorageConfigured()}
                />
              )}
              {(address || policy) && (
                <section className={ui.page} aria-labelledby="job-settings-title">
                  <SectionHeading id="job-settings-title">
                    {words(designSystemCopy, rawLocale).jobSettings}
                  </SectionHeading>
                  <div className={`${ui.formWidth} ${ui.panel} ${ui.panelBody}`}>
                    {!context.capabilities.has("project:update") ? (
                      <FactsList
                        rows={[
                          ...(address &&
                          !outcome.workspace.project.template?.fields.some(
                            (f) => f.key === "deliveryMethod",
                          )
                            ? [
                                {
                                  key: "address",
                                  label: words(quoteDocumentCopy, rawLocale).siteAddress,
                                  value: address.siteAddress || "—",
                                },
                              ]
                            : []),
                          ...(policy
                            ? [
                                {
                                  key: "assistant",
                                  label: words(assistantCopy, rawLocale).exclude,
                                  value: policy.excluded
                                    ? words(assistantCopy, rawLocale).on
                                    : words(assistantCopy, rawLocale).off,
                                },
                              ]
                            : []),
                        ]}
                      />
                    ) : (
                      <>
                        {address &&
                          !outcome.workspace.project.template?.fields.some(
                            (f) => f.key === "deliveryMethod",
                          ) && <SiteAddressForm locale={rawLocale} value={address} />}
                        {policy && (
                          <AssistantControl
                            locale={rawLocale}
                            enabled={policy.excluded}
                            template={context.firmLists?.tradeTemplate}
                            projectKey={projectKey}
                            canManage={context.capabilities.has("project:update")}
                          />
                        )}
                      </>
                    )}
                  </div>
                </section>
              )}
            </div>
          );
        }
      }
    }

    notFound();
  });
}
