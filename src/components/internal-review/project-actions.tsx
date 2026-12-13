"use client";
import { EmptyState } from "@/components/ui/empty-state";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { useCallback, useEffect, useState, useTransition } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ActionReceipt } from "@/components/internal-review/action-receipt";
import { ReviewModal } from "@/components/internal-review/review-modal";
import type { ActionListOutcome, ReceiptOutcome } from "@/modules/internal-review/domain/contracts";
import {
  getInternalReviewCopy,
  reviewStateMessage,
} from "@/modules/internal-review-experience/copy";
import {
  internalReviewHref,
  projectActionsHref,
  type InternalReviewRouteState,
} from "@/modules/internal-review-experience/route-state";
import type { Locale } from "@/modules/localization/config";
import { PageHeader } from "@/components/ui/page-header";
import { Table, NameCell } from "@/components/ui/table";
import styles from "@/components/ui/ui.module.css";

export function ProjectActions({
  locale,
  projectKey,
  listOutcome,
  receiptOutcome,
  route,
}: Readonly<{
  locale: Locale;
  projectKey: string;
  listOutcome: ActionListOutcome;
  receiptOutcome?: ReceiptOutcome | undefined;
  route: InternalReviewRouteState;
}>) {
  const words = useCompanyWords();
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const copy = words(getInternalReviewCopy, locale);
  const receipt = receiptOutcome?.kind === "AVAILABLE" ? receiptOutcome.receipt : null;
  const close = useCallback(() => {
    const href = receipt
      ? internalReviewHref(locale, projectKey, receipt, {}, "actions")
      : projectActionsHref(locale, projectKey);
    router.push(
      `${href}${route.actionKey ? `${href.includes("?") ? "&" : "?"}reviewReturn=${encodeURIComponent(route.actionKey)}` : ""}` as Route,
      { scroll: false },
    );
  }, [locale, projectKey, receipt, route.actionKey, router]);

  useEffect(() => {
    if (receiptOutcome || !route.returnId) return;
    const trigger =
      document.getElementById(`action-${route.returnId}`) ??
      document.getElementById("project-actions-title");
    trigger?.focus();
    const url = new URL(window.location.href);
    url.searchParams.delete("reviewReturn");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.searchParams.size ? `?${url.searchParams}` : ""}`,
    );
  }, [receiptOutcome, route.returnId]);

  return (
    <section className={styles.page}>
      <PageHeader
        id="project-actions-title"
        context={listOutcome.kind === "AVAILABLE" ? listOutcome.project.name : "StrideBrain"}
        title={copy.actionsTitle}
        description={copy.actionsDescription}
      />
      {listOutcome.kind === "ACTION_NOT_AUTHORIZED" ? (
        <p className={styles.notice} role="status">
          {reviewStateMessage(copy, listOutcome.kind)}
        </p>
      ) : listOutcome.actions.length === 0 ? (
        <EmptyState title={copy.actionsEmpty} />
      ) : (
        <Table
          caption={copy.actionsTitle}
          headings={[
            { label: copy.actionsTitle },
            { label: copy.assignee },
            { label: copy.dueDate },
          ]}
        >
          {listOutcome.actions.map((action) => (
            <tr key={action.businessKey}>
              <NameCell>
                <Link
                  id={`action-${action.businessKey}`}
                  className={styles.rowLink}
                  aria-busy={navigating && openingKey === action.businessKey}
                  onNavigate={(event) => {
                    event.preventDefault();
                    if (navigating) return;
                    setOpeningKey(action.businessKey);
                    startTransition(() =>
                      router.push(
                        internalReviewHref(
                          locale,
                          projectKey,
                          action,
                          { actionKey: action.businessKey },
                          "actions",
                        ) as Route,
                        { scroll: false },
                      ),
                    );
                  }}
                  href={
                    internalReviewHref(
                      locale,
                      projectKey,
                      action,
                      { actionKey: action.businessKey },
                      "actions",
                    ) as Route
                  }
                >
                  {action.title}
                  {navigating && openingKey === action.businessKey ? (
                    <span role="status"> · {copy.opening}</span>
                  ) : null}
                </Link>
                <span className={styles.marker}>{copy.open}</span>
              </NameCell>
              <td>{action.assigneeDisplayName ?? copy.unassigned}</td>
              <td>{action.dueDate ?? copy.noDueDate}</td>
            </tr>
          ))}
        </Table>
      )}
      {receiptOutcome || route.actionKey ? (
        <ReviewModal
          locale={locale}
          title={receipt ? copy.receiptTitle : copy.receiptUnavailableTitle}
          description={receipt ? copy.receiptDescription : copy.receiptUnavailableDescription}
          onClose={close}
          openerId={route.actionKey ? `action-${route.actionKey}` : "project-actions-title"}
          focusKey={receipt ? receipt.businessKey : "unavailable"}
        >
          {receipt ? <ActionReceipt receipt={receipt} locale={locale} /> : null}
        </ReviewModal>
      ) : null}
    </section>
  );
}
