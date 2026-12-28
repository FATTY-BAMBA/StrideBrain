import { TabHeaderProvider } from "@/components/ui/page-header-slots";
import { getCompanyWords } from "@/lib/server/company-copy";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { JobChatPanel } from "@/components/assistant/job-chat-panel";
import { JobChatStateProvider } from "@/components/assistant/job-chat-state";
import { ProjectLocalNav } from "@/components/projects/project-local-nav";
import styles from "@/components/assistant/job-chat-panel.module.css";
import { readProjectHeader } from "@/lib/server/project-header-service";
import { ProjectRecordHeader } from "@/components/projects/project-record-header";
import { finishedTemplate } from "@/modules/trade-templates/domain/template";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { getCatalog } from "@/modules/localization/catalog";
import { isSupportedLocale } from "@/modules/localization/config";

export default async function JobLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; projectKey: string }>;
}) {
  await requirePageIdentity();
  const { locale, projectKey } = await params;
  // Each page keeps its own locale and unavailable-state handling.
  if (!isSupportedLocale(locale)) return children;
  const words = await getCompanyWords();
  const context = await resolveServerRuntimeContext();
  if (!context?.capabilities.has("project:read")) notFound();
  const record = await readProjectHeader({ ...context, locale }, projectKey);
  if (!record) notFound();
  const member = { id: context.membershipId, canReadQuote: context.capabilities.has("quote:read") };
  const template = finishedTemplate(
    tradeTemplate(context.firmLists),
    record.templateSnapshot,
    record.status,
    record.stage,
  );
  return (
    <JobChatStateProvider key={`${locale}:${projectKey}:${member.id}`}>
      <div className={styles.body}>
        <div className={styles.recordFrame}>
          <ProjectRecordHeader
            locale={locale}
            record={record}
            canUpdate={record.status === "ACTIVE" && context.capabilities.has("project:update")}
            template={template}
            parentLabel={words(getCatalog, locale)["nav.projects"]}
            actions={
              <JobChatPanel
                key={member.id}
                locale={locale}
                projectKey={projectKey}
                canReadQuote={member.canReadQuote}
                template={template}
                {...(context.firmLists?.tradeTemplate
                  ? { jobNoun: locale === "zh-TW" ? template.jobNameZhTw : template.jobNameEn }
                  : {})}
              />
            }
          />
          <ProjectLocalNav
            locale={locale}
            projectKey={projectKey}
            labels={words(getCatalog, locale)}
            comparisonEnabled={!!template.comparisonType}
            {...(context.firmLists?.tradeTemplate
              ? { jobNoun: locale === "zh-TW" ? template.jobNameZhTw : template.jobNameEn }
              : {})}
          />
        </div>
        <TabHeaderProvider>{children}</TabHeaderProvider>
      </div>
    </JobChatStateProvider>
  );
}
