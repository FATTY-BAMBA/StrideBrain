"use client";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useReportQuoteUnsavedChanges } from "@/components/assistant/job-chat-state";
import { useRouter } from "next/navigation";
import {
  prepareQuoteDraftAction,
  previewQuoteTotalsAction,
  saveQuoteDraftAction,
  quoteDraftEvidenceAction,
} from "@/app/[locale]/projects/[projectKey]/quote/actions";
import { updateProjectStageAction } from "@/app/[locale]/projects/actions";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Paper } from "@/components/ui/paper";
import { Notice } from "@/components/ui/notice";
import { QUOTE_LIST_STATUSES, type QuoteListStatus } from "@/modules/quotes/domain/quote-list";
import { Badge } from "@/components/ui/badge";
import { EvidencePanel } from "@/components/evidence/evidence-panel";
import { QuoteIssuePanel, type IssueView } from "@/components/quote-issue/quote-issue-panel";
import type {
  EvidencePanelOutcome,
  EvidencePanelSelection,
} from "@/modules/evidence-panel/contracts";
import type { QuoteDraftView } from "@/modules/quote-draft/application/get-quote-draft";
import type { PrepareDraftOutcome } from "@/modules/quote-draft/application/prepare-quote-draft";
import type {
  QuoteDocumentDraft,
  QuoteDocumentLine,
  QuoteDocumentSection,
} from "@/modules/quote-draft/domain/document-input";
import type { DraftBasis } from "@/modules/quote-draft/domain/draft-policy";
import type { QuoteDocumentAmounts } from "@/modules/finance/quote-totals";
import type { Locale } from "@/modules/localization/config";
import { formatMoney } from "@/modules/finance/format-money";
import { quoteDraftCopy, quoteTemplate } from "@/modules/localization/quote-draft";
import { quoteIssueCopy } from "@/modules/localization/quote-issue";
import { quoteDocumentCopy } from "@/modules/localization/quote-document";
import { categoryLabel } from "@/modules/localization/jobs";
import { QuoteItemDescription } from "@/components/price-list/quote-item-description";
import {
  editorValidation,
  identifyDocument,
  emptyItem,
  documentIdentity,
} from "./editor-validation";
import { useLeaveGuard } from "./use-leave-guard";
import { RowMenu } from "./row-menu";
import { Dialog } from "@/components/ui/dialog";
import { QuoteComparisonPanel } from "./quote-comparison-panel";
import { CategoryReference } from "./category-reference";
import ui from "@/components/ui/ui.module.css";
import styles from "./quote-document.module.css";
type Available = Extract<QuoteDraftView, { kind: "AVAILABLE" }>;
type Reference = {
  categoryId: string;
  basis: DraftBasis | null;
  unavailable: boolean;
  outdated: boolean;
};
function references(view: Available): Reference[] {
  return [
    ...new Set([
      ...view.job.commercialCategoryIds,
      ...(view.saved?.lines.map((line) => line.categoryId).filter(Boolean) ?? []),
    ]),
  ].map((categoryId) => {
    const line = view.saved?.lines.find(
      (item) => item.categoryId === categoryId && (item.recorded || item.basisUnavailable),
    );
    return {
      categoryId,
      basis: line?.recorded?.basis ?? null,
      unavailable: line?.basisUnavailable ?? false,
      outdated: line?.basisOutOfDate ?? false,
    };
  });
}
function newSection(): QuoteDocumentSection {
  return { id: crypto.randomUUID(), title: "", categoryId: null, lines: [] };
}
function documentFor(view: Available): QuoteDocumentDraft {
  return view.saved?.document
    ? identifyDocument({
        sections: view.saved.document.sections,
        discount: view.saved.document.discount,
      })
    : {
        sections: [
          {
            ...newSection(),
            lines: [emptyItem()],
            title: tradeTemplate(view.job.catalog).usesArea ? "" : (view.job.item ?? view.job.name),
          },
        ],
        discount: { label: "", amount: "0" },
      };
}
export function QuoteDocumentEditor({
  initial,
  issue,
  locale,
  preparation,
}: {
  initial: Available;
  issue: IssueView | null;
  locale: Locale;
  preparation?: Extract<PrepareDraftOutcome, { kind: "PREPARED" }> | null;
}) {
  const words = useCompanyWords(initial.job.catalog);
  const copy = words(quoteDocumentCopy, locale),
    draftCopy = {
      ...words(quoteDraftCopy, locale),
      ...(!tradeTemplate(initial.job.catalog).usesArea
        ? {
            move:
              locale === "zh-TW"
                ? `將${tradeTemplate(initial.job.catalog).jobNameZhTw}移至${tradeTemplate(initial.job.catalog).stages.find((s) => s.key === "quote")!.labelZhTw}`
                : `Move ${tradeTemplate(initial.job.catalog).jobNameEn.toLowerCase()} to ${tradeTemplate(initial.job.catalog).stages.find((s) => s.key === "quote")!.labelEn}`,
            moved: locale === "zh-TW" ? "階段已更新。" : "Stage updated.",
          }
        : {}),
    },
    issueCopy = words(quoteIssueCopy, locale),
    router = useRouter();
  const workspaceRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!initial.saved && initial.canDraft)
      workspaceRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
  }, [initial.saved, initial.canDraft]);
  const [view, setView] = useState(initial),
    [document, setDocument] = useState(() => documentFor(initial));
  const [savedDocument, setSavedDocument] = useState(() => JSON.stringify(document));
  const [calculated, setCalculated] = useState<QuoteDocumentAmounts | null>(
    initial.saved?.document
      ? {
          ...initial.saved.document,
          sections: document.sections.map((section, i) => ({
            ...initial.saved!.document!.sections[i]!,
            id: section.id!,
            lines: section.lines.map((line, j) => ({
              ...initial.saved!.document!.sections[i]!.lines[j]!,
              id: line.id!,
            })),
          })),
        }
      : null,
  );
  const [savedCalculated, setSavedCalculated] = useState(calculated);
  const [previewState, setPreviewState] = useState<"current" | "pending" | "failed">("current");
  const [retry, setRetry] = useState(0);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(!/^0(?:\.0+)?$/.test(document.discount.amount));
  const [categoryTotals, setCategoryTotals] = useState(initial.categoryTotals ?? []);
  const [referenceRows, setReferences] = useState(() =>
    preparation
      ? preparation.preparation.suggestions.map((suggestion) => ({
          ...suggestion,
          unavailable: false,
          outdated: false,
        }))
      : references(initial),
  );
  const [token, setToken] = useState<string | null>(preparation?.token ?? null),
    [key, setKey] = useState(() => crypto.randomUUID());
  const [firstSave, setFirstSave] = useState(false),
    [moved, setMoved] = useState(false);
  const [reviewState, setReviewState] = useState<{ issueKey: string; active: boolean } | null>(
    null,
  );
  const [validUntil, setValidUntil] = useState(issue?.defaults.validUntil);
  const issueKey = `${issue?.versionId}:${issue?.status}`;
  const reviewing = reviewState?.issueKey === issueKey && reviewState.active;
  const [selectedLanguage, setSelectedLanguage] = useState<{
    issueKey: string;
    language: Locale;
  } | null>(null);
  const documentLanguage =
    selectedLanguage?.issueKey === issueKey
      ? selectedLanguage.language
      : (issue?.defaults.language ?? locale);
  const [leaveMessage, setLeaveMessage] = useState("");
  const saveFocus = useRef<HTMLElement | null>(null);
  const discountFocus = useRef(false);
  const discountAmountRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState(""),
    [pending, start] = useTransition();
  useEffect(() => {
    if (discountFocus.current) {
      (discountOpen
        ? discountAmountRef.current
        : workspaceRef.current?.querySelector<HTMLButtonElement>("[data-apply-discount]")
      )?.focus();
      discountFocus.current = false;
    }
  }, [discountOpen]);
  const [evidence, setEvidence] = useState<{
    categoryId: string;
    outcome: EvidencePanelOutcome;
    selection?: EvidencePanelSelection;
  } | null>(null);
  const validation = editorValidation(document, attemptedSave);
  const serialized = JSON.stringify(document),
    dirty = documentIdentity(document) !== documentIdentity(JSON.parse(savedDocument));
  useReportQuoteUnsavedChanges(dirty);
  const leaveGuard = useLeaveGuard(dirty);
  const editable = view.canDraft && initial.canDraft;
  const currentVersion = view.saved?.id ?? null;
  const receivePreparation = useCallback(
    (result: Extract<PrepareDraftOutcome, { kind: "PREPARED" }>) => {
      if (result.preparation.baseVersionId !== currentVersion) return;
      setToken(result.token);
      setReferences(
        result.preparation.suggestions.map((suggestion) => ({
          ...suggestion,
          unavailable: false,
          outdated: false,
        })),
      );
    },
    [currentVersion],
  );
  const canIssueSaved =
    !!currentVersion && currentVersion === issue?.versionId && !dirty && !pending;
  useEffect(() => {
    if (!pending && saveFocus.current && !saveFocus.current.matches(":disabled")) {
      saveFocus.current.focus();
      saveFocus.current = null;
    }
  }, [pending, canIssueSaved]);
  const lineCount = document.sections.reduce((count, section) => count + section.lines.length, 0);
  const cancelPreview = useRef<(() => void) | null>(null);
  const previewInFlight = useRef<Promise<unknown> | null>(null);
  const focusLine = useRef<string | null>(null);
  useEffect(() => {
    if (!editable || !dirty || pending || !editorValidation(JSON.parse(serialized)).valid) return;
    let active = true;
    let deadline: ReturnType<typeof setTimeout>;
    const timer = setTimeout(() => {
      deadline = setTimeout(() => {
        if (active) {
          active = false;
          setPreviewState("failed");
        }
      }, 20000);
      const request = previewQuoteTotalsAction(locale, {
        projectKey: view.job.businessKey,
        ...JSON.parse(serialized),
      })
        .then((value) => {
          if (!active) return;
          clearTimeout(deadline);
          if (value?.sections) {
            setCalculated(value);
            setCategoryTotals(value.categoryTotals ?? []);
            setPreviewState("current");
          } else setPreviewState("failed");
        })
        .catch(() => {
          if (active) {
            clearTimeout(deadline);
            setPreviewState("failed");
          }
        });
      previewInFlight.current = request;
      void request.finally(() => {
        if (previewInFlight.current === request) previewInFlight.current = null;
      });
    }, 300);
    const cancel = () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(deadline);
    };
    cancelPreview.current = cancel;
    return cancel;
  }, [serialized, locale, editable, dirty, pending, view.job.businessKey, retry]);
  useEffect(() => {
    if (focusLine.current) {
      workspaceRef.current
        ?.querySelector<HTMLTextAreaElement>(`[data-line-id="${focusLine.current}"] textarea`)
        ?.focus();
      focusLine.current = null;
    }
    workspaceRef.current?.querySelectorAll("textarea").forEach((field) => {
      field.style.height = "auto";
      field.style.height = `${field.scrollHeight}px`;
    });
  }, [serialized]);
  function change(next: QuoteDocumentDraft) {
    setDocument(next);
    if (documentIdentity(next) === documentIdentity(JSON.parse(savedDocument))) {
      setCalculated(savedCalculated);
      setCategoryTotals(view.categoryTotals ?? []);
      setPreviewState("current");
    } else {
      setMessage("");
      setPreviewState("pending");
    }
  }
  function sectionAt(index: number, patch: Partial<QuoteDocumentSection>) {
    change({
      ...document,
      sections: document.sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    });
  }
  function lineAt(si: number, li: number, next: QuoteDocumentLine) {
    sectionAt(si, {
      lines: document.sections[si]!.lines.map((line, i) => (i === li ? next : line)),
    });
  }
  function move<T>(items: readonly T[], index: number, offset: number): T[] {
    const result = [...items],
      other = index + offset;
    if (other < 0 || other >= items.length) return result;
    [result[index], result[other]] = [result[other]!, result[index]!];
    return result;
  }
  function addLine(si: number, kind: QuoteDocumentLine["kind"]) {
    if (lineCount >= 300) return;
    const base = { id: crypto.randomUUID(), description: "" };
    const line: QuoteDocumentLine =
      kind === "NOTE"
        ? { ...base, kind }
        : kind === "PERCENTAGE"
          ? { ...base, kind, percentage: "", remark: "" }
          : emptyItem();
    focusLine.current = line.id!;
    sectionAt(si, { lines: [...document.sections[si]!.lines, line] });
  }
  function save(afterSave?: () => void, submitter?: HTMLElement | null) {
    if (afterSave) setLeaveMessage("");
    setAttemptedSave(true);
    if (!editorValidation(document, true).valid) return;
    cancelPreview.current?.();
    if (!afterSave) saveFocus.current = submitter ?? null;
    start(async () => {
      try {
        if (previewInFlight.current) {
          let deadline: ReturnType<typeof setTimeout> | undefined;
          try {
            await Promise.race([
              previewInFlight.current,
              new Promise<void>((resolve) => {
                deadline = setTimeout(resolve, 20000);
              }),
            ]);
          } finally {
            clearTimeout(deadline);
          }
        }
        const response = await saveQuoteDraftAction(locale, {
          projectKey: view.job.businessKey,
          baseVersionId: currentVersion,
          idempotencyKey: key,
          preparationToken: token,
          ...document,
        });
        const resultMessage =
          response.result.kind === "SAVED"
            ? quoteTemplate(draftCopy.saved, { version: response.result.versionNumber })
            : draftCopy[response.result.kind];
        setMessage(resultMessage);
        if (afterSave) setLeaveMessage(resultMessage);
        if (response.result.kind === "SAVED" && response.view?.kind === "AVAILABLE") {
          setFirstSave(response.result.firstSave);
          const next = documentFor(response.view);
          setView(response.view);
          setDocument(next);
          setSavedDocument(JSON.stringify(next));
          setSavedCalculated(response.view.saved?.document ?? null);
          setCalculated(response.view.saved?.document ?? null);
          setPreviewState("current");
          setAttemptedSave(false);
          setCategoryTotals(response.view.categoryTotals ?? []);
          setReferences(references(response.view));
          setToken(null);
          setKey(crypto.randomUUID());
          router.refresh();
          afterSave?.();
        }
      } catch {
        setMessage(draftCopy.UNAVAILABLE);
        if (afterSave) setLeaveMessage(draftCopy.UNAVAILABLE);
      }
    });
  }
  function moveToReview() {
    start(async () => {
      const form = new FormData();
      for (const [key, value] of Object.entries({
        locale,
        businessKey: view.job.businessKey,
        expectedStage: view.job.stage,
        stage: "QUOTE_REVIEW",
        idempotencyKey: crypto.randomUUID(),
      }))
        form.set(key, value);
      const result = await updateProjectStageAction({}, form);
      if (result.message === "updated") {
        setMoved(true);
        setMessage(draftCopy.moved);
      } else setMessage(draftCopy.UNAVAILABLE);
    });
  }
  const [referencePending, startReference] = useTransition();
  function refresh() {
    startReference(async () => {
      const result = await prepareQuoteDraftAction(locale, view.job.businessKey);
      if (result.kind !== "PREPARED") {
        setMessage(draftCopy[result.kind]);
        return;
      }
      setToken(result.token);
      setReferences(
        result.preparation.suggestions.map((suggestion) => ({
          ...suggestion,
          unavailable: false,
          outdated: false,
        })),
      );
      setMessage(draftCopy.refreshHint);
    });
  }
  function applySuggestion(row: Reference) {
    const mapped = document.sections.filter((section) => section.categoryId === row.categoryId);
    if (
      !row.basis?.suggestedAmount ||
      row.outdated ||
      mapped.some((section) => section.lines.length > 0) ||
      lineCount >= 300
    )
      return;
    const index = document.sections.findIndex((section) => section.categoryId === row.categoryId);
    if (index < 0) return;
    sectionAt(index, {
      lines: [
        {
          id: crypto.randomUUID(),
          kind: "ITEM",
          description: categoryLabel(locale, row.categoryId, view.job.catalog.workCategories),
          quantity: "1",
          unit: "式",
          unitPrice: row.basis.suggestedAmount,
          remark: "",
        },
      ],
    });
  }
  function sources(categoryId: string, selection?: EvidencePanelSelection) {
    start(async () => {
      const outcome = await quoteDraftEvidenceAction(locale, {
        projectKey: view.job.businessKey,
        categoryId,
        preparationToken: token,
        selection,
      });
      setEvidence({ categoryId, outcome, ...(selection ? { selection } : {}) });
    });
  }
  const stale = previewState !== "current" || !validation.valid;
  const previewMessage = validation.incomplete
    ? copy.incomplete.replace("{count}", String(validation.incomplete))
    : validation.malformed
      ? copy.malformed
      : previewState === "failed"
        ? copy.previewFailed
        : validation.valid && previewState === "pending"
          ? copy.updating
          : "";
  const savePrimary = !view.saved || dirty || !issue?.canIssue;
  const header = issue?.issuedHeader ?? view.job.header;
  const format = (amount: string | null | undefined) =>
    amount == null ? "—" : formatMoney(amount, view.job.currency);
  return (
    <section className={styles.workspace} aria-busy={pending} ref={workspaceRef}>
      <PageHeader
        context={`${view.job.businessKey} · ${view.job.name}`}
        title={copy.title}
        badge={
          <span className={styles.saveBadge}>
            {!editable
              ? copy.saveStateReadOnly
              : !view.saved || dirty
                ? copy.saveStateUnsaved
                : copy.saveStateSaved.replace("{version}", String(view.saved.versionNumber))}
          </span>
        }
        actions={
          view.canReadAmounts && editable ? (
            <>
              <Button
                variant="secondary"
                type="submit"
                form="quote-document-preview"
                disabled={!canIssueSaved}
              >
                {issueCopy.preview}
              </Button>
              <Button
                variant={savePrimary ? "primary" : "secondary"}
                type="submit"
                form="quote-document-save"
                disabled={pending}
              >
                {draftCopy.save}
              </Button>
              {issue?.canIssue && (
                <Button
                  variant={!savePrimary && !reviewing ? "primary" : "secondary"}
                  type="submit"
                  form="quote-document-prepare"
                  disabled={!canIssueSaved}
                >
                  {issueCopy.prepare}
                </Button>
              )}
            </>
          ) : undefined
        }
      />
      {(message || firstSave) && (
        <div className={styles.saveNotice}>
          {message && <Notice>{message}</Notice>}
          {firstSave &&
            !moved &&
            view.canUpdateStage &&
            ["DISCOVERY", "DESIGN"].includes(view.job.stage) && (
              <Button disabled={pending} onClick={moveToReview}>
                {draftCopy.move}
              </Button>
            )}
        </div>
      )}
      <div className={styles.layout}>
        <div className={styles.main}>
          <Paper className={styles.document} aria-label={copy.title}>
            <header className={styles.documentHeader}>
              <h2>{header?.firmName ? `${header.firmName} · ${copy.title}` : copy.title}</h2>
              <dl className={styles.meta}>
                {[
                  [copy.client, header?.clientName],
                  [copy.contact, header?.contactPerson],
                  [copy.clientAddress, header?.clientAddress],
                  [copy.clientTaxId, header?.clientTaxId],
                  [copy.project, issue?.issuedHeader?.projectName ?? view.job.name],
                  [copy.siteAddress, issue?.issuedHeader?.siteAddress ?? view.job.siteAddress],
                  [copy.issueDate, issue?.issuedHeader?.issueDate ?? issue?.today],
                  [issueCopy.validUntil, issue?.issuedHeader?.validUntil ?? validUntil],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} style={{ display: "contents" }}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
              {issue?.status && QUOTE_LIST_STATUSES.includes(issue.status as QuoteListStatus) && (
                <Badge words={words} status={issue.status as QuoteListStatus} locale={locale} />
              )}
            </header>
            {!view.canReadAmounts ? (
              <div
                className={styles.scroll}
                data-quote-scroll
                tabIndex={0}
                role="region"
                aria-label={copy.documentLines}
              >
                <p>{draftCopy.restricted}</p>
                {view.structure?.sections.map((section, si) => (
                  <section key={si}>
                    <h3>{section.title || copy.section}</h3>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          {[copy.number, copy.item, copy.unit, copy.quantity, copy.remarks].map(
                            (label) => (
                              <th key={label}>{label}</th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {section.lines.map((line, li) => (
                          <tr key={li}>
                            <td>{li + 1}</td>
                            <td>{line.description}</td>
                            <td>{line.unit}</td>
                            <td>{line.quantity}</td>
                            <td>{line.remark}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ))}
              </div>
            ) : (
              <>
                <form
                  noValidate
                  id="quote-document-save"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!pending && editable)
                      save(undefined, (event.nativeEvent as SubmitEvent).submitter);
                  }}
                >
                  <div
                    className={styles.scroll}
                    data-quote-scroll
                    tabIndex={0}
                    role="region"
                    aria-label={copy.editLines}
                  >
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          {[
                            copy.number,
                            copy.item,
                            copy.unit,
                            copy.quantity,
                            copy.price,
                            copy.amount,
                            copy.remarks,
                            ...(editable ? [copy.lineActions] : []),
                          ].map((label) => (
                            <th key={label}>
                              {label === copy.lineActions ? (
                                <span className={ui.srOnly}>{label}</span>
                              ) : (
                                label
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      {document.sections.map((section, si) => (
                        <tbody key={section.id ?? si} data-section={si + 1}>
                          <tr className={styles.sectionRow}>
                            <td colSpan={5}>
                              {editable ? (
                                <div className={styles.sectionHeader}>
                                  <label>
                                    <input
                                      className={ui.input}
                                      aria-label={`${copy.sectionTitle} ${si + 1}`}
                                      placeholder={copy.sectionTitle}
                                      aria-invalid={
                                        validation.fields.has(`section.${si}.title`) || undefined
                                      }
                                      maxLength={80}
                                      value={section.title}
                                      disabled={!editable || pending}
                                      onChange={(event) =>
                                        sectionAt(si, { title: event.target.value })
                                      }
                                    />
                                  </label>
                                  {(view.job.commercialCategoryIds.length > 0 ||
                                    section.categoryId) && (
                                    <label>
                                      {copy.category}
                                      <select
                                        className={ui.input}
                                        value={section.categoryId ?? ""}
                                        disabled={!editable || pending}
                                        onChange={(event) =>
                                          sectionAt(si, { categoryId: event.target.value || null })
                                        }
                                      >
                                        <option value="">{copy.noCategory}</option>
                                        {[
                                          ...new Set([
                                            ...view.job.commercialCategoryIds,
                                            ...(section.categoryId ? [section.categoryId] : []),
                                          ]),
                                        ].map((id) => (
                                          <option key={id} value={id}>
                                            {categoryLabel(
                                              locale,
                                              id,
                                              view.job.catalog.workCategories,
                                            )}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                  )}
                                </div>
                              ) : (
                                <div className={styles.sectionHeader}>
                                  <strong>{section.title}</strong>
                                  {section.categoryId && (
                                    <span>
                                      {categoryLabel(
                                        locale,
                                        section.categoryId,
                                        view.job.catalog.workCategories,
                                      )}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className={`${styles.sectionTotal} ${stale ? styles.stale : ""}`}>
                              <small>{copy.sectionSubtotal}</small>
                              {format(
                                calculated?.sections.find((item) => item.id === section.id)
                                  ?.subtotal,
                              )}
                            </td>
                            <td colSpan={editable ? 2 : 1} className={styles.menuCell}>
                              {editable && (
                                <RowMenu label={`${copy.sectionActions} ${si + 1}`}>
                                  <Button
                                    disabled={pending || si === 0}
                                    onClick={() =>
                                      change({
                                        ...document,
                                        sections: move(document.sections, si, -1),
                                      })
                                    }
                                  >
                                    {copy.up}
                                  </Button>
                                  <Button
                                    disabled={pending || si === document.sections.length - 1}
                                    onClick={() =>
                                      change({
                                        ...document,
                                        sections: move(document.sections, si, 1),
                                      })
                                    }
                                  >
                                    {copy.down}
                                  </Button>
                                  <Button
                                    variant="danger"
                                    disabled={pending || document.sections.length === 1}
                                    onClick={() =>
                                      change({
                                        ...document,
                                        sections: document.sections.filter((_, i) => i !== si),
                                      })
                                    }
                                  >
                                    {copy.removeSection}
                                  </Button>
                                </RowMenu>
                              )}
                            </td>
                          </tr>
                          {section.lines.map((line, li) => {
                            const disabled = !editable || pending,
                              label = `${si + 1}.${li + 1}`;
                            const amount = calculated?.sections
                              .flatMap((item) => item.lines)
                              .find((item) => item.id === line.id)?.amount;
                            const invalid = (field: string) =>
                              validation.fields.has(`${si}.${li}.${field}`) || undefined;
                            const renderRow = (description: ReactNode) => (
                              <tr
                                key={line.id ?? li}
                                data-quote-line
                                data-line-id={line.id}
                                data-line-kind={line.kind}
                              >
                                <td>{li + 1}</td>
                                <td data-label={copy.item} colSpan={line.kind === "NOTE" ? 6 : 1}>
                                  {description}
                                  {line.kind === "NOTE" && <small>{copy.note}</small>}
                                </td>
                                {line.kind === "ITEM" && (
                                  <>
                                    <td data-label={copy.unit} data-field="unit">
                                      {editable ? (
                                        <input
                                          aria-label={`${copy.unit} ${label}`}
                                          aria-invalid={invalid("unit")}
                                          required
                                          list="quote-unit-suggestions"
                                          maxLength={8}
                                          value={line.unit}
                                          disabled={disabled}
                                          onChange={(event) =>
                                            lineAt(si, li, { ...line, unit: event.target.value })
                                          }
                                        />
                                      ) : (
                                        <span className={styles.numeric}>{line.unit}</span>
                                      )}
                                    </td>
                                    <td data-label={copy.quantity} data-field="quantity">
                                      {editable ? (
                                        <input
                                          className={styles.numeric}
                                          aria-label={`${copy.quantity} ${label}`}
                                          aria-invalid={invalid("quantity")}
                                          required
                                          inputMode="decimal"
                                          pattern="[0-9]+(\.[0-9]{1,2})?"
                                          maxLength={17}
                                          value={line.quantity}
                                          disabled={disabled}
                                          onChange={(event) =>
                                            lineAt(si, li, {
                                              ...line,
                                              quantity: event.target.value,
                                            })
                                          }
                                        />
                                      ) : (
                                        <span className={styles.numeric}>{line.quantity}</span>
                                      )}
                                    </td>
                                    <td data-label={copy.price} data-field="price">
                                      {editable ? (
                                        <input
                                          className={styles.numeric}
                                          aria-label={`${copy.price} ${label}`}
                                          aria-invalid={invalid("unitPrice")}
                                          required
                                          inputMode="decimal"
                                          pattern="[0-9]+(\.[0-9]{1,2})?"
                                          maxLength={17}
                                          value={line.unitPrice}
                                          disabled={disabled}
                                          onChange={(event) =>
                                            lineAt(si, li, {
                                              ...line,
                                              unitPrice: event.target.value,
                                            })
                                          }
                                        />
                                      ) : (
                                        <span className={styles.numeric}>
                                          {format(line.unitPrice)}
                                        </span>
                                      )}
                                      <small className={styles.numeric}>
                                        {editable && /^\d+(\.\d{1,2})?$/.test(line.unitPrice)
                                          ? format(line.unitPrice)
                                          : ""}
                                      </small>
                                    </td>
                                  </>
                                )}
                                {line.kind === "PERCENTAGE" && (
                                  <td colSpan={3}>
                                    <label>
                                      {copy.percentage}
                                      {editable ? (
                                        <input
                                          className={styles.numeric}
                                          aria-label={`${copy.percentage} ${label}`}
                                          aria-invalid={invalid("percentage")}
                                          required
                                          inputMode="decimal"
                                          pattern="[0-9]+(\.[0-9]{1,2})?"
                                          maxLength={9}
                                          value={line.percentage}
                                          disabled={disabled}
                                          onChange={(event) =>
                                            lineAt(si, li, {
                                              ...line,
                                              percentage: event.target.value,
                                            })
                                          }
                                        />
                                      ) : (
                                        <span>{line.percentage}</span>
                                      )}
                                      %
                                    </label>
                                  </td>
                                )}
                                {line.kind !== "NOTE" && (
                                  <>
                                    <td data-label={copy.amount} className={styles.numeric}>
                                      <output
                                        className={stale ? styles.stale : undefined}
                                        aria-label={`${copy.amount} ${label}`}
                                      >
                                        {format(amount)}
                                      </output>
                                    </td>
                                    <td
                                      data-label={
                                        editable || line.remark.trim() ? copy.remarks : undefined
                                      }
                                      data-field="remark"
                                      className={
                                        !editable && !line.remark.trim()
                                          ? styles.emptyRemark
                                          : undefined
                                      }
                                    >
                                      {editable ? (
                                        <textarea
                                          aria-label={`${copy.remarks} ${label}`}
                                          aria-invalid={invalid("remark")}
                                          rows={1}
                                          maxLength={200}
                                          value={line.remark}
                                          disabled={disabled}
                                          onChange={(event) =>
                                            lineAt(si, li, { ...line, remark: event.target.value })
                                          }
                                        />
                                      ) : (
                                        <span>{line.remark}</span>
                                      )}
                                    </td>
                                  </>
                                )}
                                {editable && (
                                  <td className={styles.menuCell}>
                                    <RowMenu label={`${copy.lineActions} ${label}`}>
                                      <Button
                                        disabled={disabled || li === 0}
                                        onClick={() =>
                                          sectionAt(si, { lines: move(section.lines, li, -1) })
                                        }
                                      >
                                        {copy.up}
                                      </Button>
                                      <Button
                                        disabled={disabled || li === section.lines.length - 1}
                                        onClick={() =>
                                          sectionAt(si, { lines: move(section.lines, li, 1) })
                                        }
                                      >
                                        {copy.down}
                                      </Button>
                                      <Button
                                        disabled={disabled || lineCount >= 300}
                                        onClick={() =>
                                          sectionAt(si, {
                                            lines: [
                                              ...section.lines.slice(0, li + 1),
                                              { ...line, id: crypto.randomUUID() },
                                              ...section.lines.slice(li + 1),
                                            ],
                                          })
                                        }
                                      >
                                        {copy.duplicate}
                                      </Button>
                                      <Button
                                        variant="danger"
                                        disabled={disabled}
                                        onClick={() =>
                                          sectionAt(si, {
                                            lines: section.lines.filter((_, i) => i !== li),
                                          })
                                        }
                                      >
                                        {copy.remove}
                                      </Button>
                                    </RowMenu>
                                  </td>
                                )}
                              </tr>
                            );
                            return line.kind === "ITEM" ? (
                              <QuoteItemDescription
                                key={line.id ?? li}
                                renderRow={renderRow}
                                line={line}
                                projectKey={view.job.businessKey}
                                locale={locale}
                                label={`${copy.item} ${label}`}
                                disabled={disabled}
                                editable={editable}
                                invalid={!!invalid("description")}
                                columns={editable ? 8 : 7}
                                onChange={(item) => lineAt(si, li, item)}
                              />
                            ) : (
                              renderRow(
                                editable ? (
                                  <textarea
                                    aria-label={`${copy.item} ${label}`}
                                    aria-invalid={!!invalid("description")}
                                    required
                                    rows={1}
                                    maxLength={500}
                                    value={line.description}
                                    disabled={disabled}
                                    onChange={(event) =>
                                      lineAt(si, li, { ...line, description: event.target.value })
                                    }
                                  />
                                ) : (
                                  <span>{line.description}</span>
                                ),
                              )
                            );
                          })}
                          {!section.lines.length && (
                            <tr>
                              <td colSpan={editable ? 8 : 7}>{copy.empty}</td>
                            </tr>
                          )}
                          {editable && (
                            <tr>
                              <td colSpan={8}>
                                {editable && (
                                  <div className={styles.addControls}>
                                    <Button
                                      disabled={pending || lineCount >= 300}
                                      onClick={() => addLine(si, "ITEM")}
                                    >
                                      {copy.addItem}
                                    </Button>
                                    <RowMenu label={`${copy.more} ${si + 1}`} trigger={copy.more}>
                                      <Button
                                        disabled={pending || lineCount >= 300}
                                        onClick={() => addLine(si, "PERCENTAGE")}
                                      >
                                        {copy.addFee}
                                      </Button>
                                      <Button
                                        disabled={pending || lineCount >= 300}
                                        onClick={() => addLine(si, "NOTE")}
                                      >
                                        {copy.addNote}
                                      </Button>
                                    </RowMenu>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      ))}
                    </table>
                    {editable && (
                      <Button
                        disabled={pending || document.sections.length >= 30}
                        onClick={() =>
                          change({ ...document, sections: [...document.sections, newSection()] })
                        }
                      >
                        {copy.addSection}
                      </Button>
                    )}
                    {lineCount >= 300 && <p role="status">{copy.lineLimit}</p>}
                    {document.sections.length >= 30 && <p role="status">{copy.sectionLimit}</p>}
                    <datalist id="quote-unit-suggestions">
                      {[
                        ...new Set(
                          view.job.catalog.quoteUnits
                            .filter((unit) => unit.active)
                            .flatMap((unit) =>
                              locale === "zh-TW"
                                ? [unit.nameZhTw, unit.nameEn]
                                : [unit.nameEn, unit.nameZhTw],
                            ),
                        ),
                      ]
                        .filter((name) => name.length <= 8)
                        .map((name) => (
                          <option key={name} value={name} />
                        ))}
                    </datalist>
                  </div>
                </form>
              </>
            )}
          </Paper>
        </div>
        <aside className={styles.aside} aria-label={copy.settings}>
          {view.canReadAmounts && (
            <div
              data-quote-totals
              className={`${styles.totals} ${stale ? styles.stale : ""}`}
              aria-live="polite"
            >
              {calculated ? (
                <dl>
                  {[
                    [copy.subtotal, calculated.subtotal],
                    ...calculated.percentageLines.map((line) => [
                      `${line.description} (${line.percentage}%)`,
                      line.amount,
                    ]),
                    ...(!/^0(?:\.0+)?$/.test(calculated.discount.amount)
                      ? [
                          [
                            calculated.discount.label ||
                              words(quoteDocumentCopy, documentLanguage).discount,
                            `-${calculated.discount.amount}`,
                          ],
                        ]
                      : []),
                    [copy.beforeTax, calculated.amountBeforeTax],
                    [copy.tax, calculated.taxAmount],
                    [copy.total, calculated.totalAmount],
                  ].map(([label, amount], i, all) => (
                    <div
                      key={`${label}-${i}`}
                      className={i === all.length - 1 ? styles.total : undefined}
                      style={{ display: "contents" }}
                    >
                      <dt>{label}</dt>
                      <dd>{format(amount)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <dl>
                  {[copy.subtotal, copy.beforeTax, copy.tax, copy.total].map((label) => (
                    <div key={label} style={{ display: "contents" }}>
                      <dt>{label}</dt>
                      <dd>—</dd>
                    </div>
                  ))}
                </dl>
              )}
              {previewMessage && <p role="status">{previewMessage}</p>}
              {previewState === "failed" && validation.valid && (
                <Button
                  onClick={() => {
                    setPreviewState("pending");
                    setRetry((value) => value + 1);
                  }}
                >
                  {copy.retry}
                </Button>
              )}
            </div>
          )}
          {editable && (
            <div className={styles.settings}>
              {!discountOpen ? (
                <Button
                  data-apply-discount
                  onClick={() => {
                    discountFocus.current = true;
                    setDiscountOpen(true);
                  }}
                >
                  {copy.applyDiscount}
                </Button>
              ) : (
                <>
                  <label>
                    {copy.discountLabel}
                    <input
                      className={ui.input}
                      maxLength={40}
                      value={document.discount.label}
                      aria-invalid={validation.fields.has("discount.label") || undefined}
                      placeholder={words(quoteDocumentCopy, documentLanguage).discount}
                      disabled={pending}
                      onChange={(event) =>
                        change({
                          ...document,
                          discount: { ...document.discount, label: event.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    {copy.discountAmount}
                    <input
                      className={ui.input}
                      ref={discountAmountRef}
                      form="quote-document-save"
                      required
                      inputMode="numeric"
                      pattern="[0-9]+(\.00)?"
                      maxLength={21}
                      value={document.discount.amount}
                      aria-invalid={validation.fields.has("discount.amount") || undefined}
                      disabled={pending}
                      onChange={(event) =>
                        change({
                          ...document,
                          discount: { ...document.discount, amount: event.target.value },
                        })
                      }
                    />
                  </label>
                  <Button
                    onClick={() => {
                      change({ ...document, discount: { label: "", amount: "0" } });
                      discountFocus.current = true;
                      setDiscountOpen(false);
                    }}
                  >
                    {copy.removeDiscount}
                  </Button>
                </>
              )}
              <details>
                <summary>{copy.rules}</summary>
                <p>{copy.fees}</p>
                <p>{copy.limit}</p>
              </details>
            </div>
          )}
          {view.canReadAmounts && tradeTemplate(view.job.catalog).comparisonType && (
            <QuoteComparisonPanel
              key={currentVersion ?? "unsaved"}
              locale={locale}
              projectKey={view.job.businessKey}
              closed={view.job.stage === "COMPLETE"}
              onPrepared={receivePreparation}
            >
              <h2>{copy.references}</h2>
              {editable && (
                <Button disabled={referencePending || pending} onClick={refresh}>
                  {draftCopy.refresh}
                </Button>
              )}
              {referenceRows
                .filter((row) =>
                  document.sections.some((section) => section.categoryId === row.categoryId),
                )
                .map((row) => {
                  const sections = document.sections.filter(
                    (section) => section.categoryId === row.categoryId,
                  );
                  return (
                    <CategoryReference
                      key={row.categoryId}
                      locale={locale}
                      job={view.job}
                      {...row}
                      sectionTitles={sections.map((section) => section.title || copy.section)}
                      amount={
                        categoryTotals.find((total) => total.categoryId === row.categoryId)
                          ?.amount ?? null
                      }
                      canUse={
                        editable &&
                        sections.length > 0 &&
                        sections.every((section) => section.lines.length === 0)
                      }
                      pending={referencePending || pending}
                      onUse={() => applySuggestion(row)}
                      onSources={() => sources(row.categoryId)}
                    />
                  );
                })}
            </QuoteComparisonPanel>
          )}
          {issue ? (
            <QuoteIssuePanel
              key={issueKey}
              view={issue}
              locale={locale}
              disabled={pending || (editable && !canIssueSaved)}
              externalActions={editable}
              dirty={dirty}
              draftVersion={view.saved?.versionNumber ?? null}
              onReviewChange={(active) => setReviewState({ issueKey, active })}
              onOptionsChange={(options) => {
                setValidUntil(options.validUntil);
                setSelectedLanguage({ issueKey, language: options.language });
              }}
            />
          ) : view.canReadAmounts ? (
            <p>{draftCopy.UNAVAILABLE}</p>
          ) : null}
        </aside>
      </div>
      {view.canReadAmounts && (
        <div className={styles.bottomBar}>
          <span className={stale ? styles.stale : undefined}>
            {copy.total}
            <strong>{format(calculated?.totalAmount)}</strong>
          </span>
          {editable && !reviewing && (
            <Button
              variant="primary"
              type="submit"
              form={savePrimary ? "quote-document-save" : "quote-document-prepare"}
              disabled={pending || (!savePrimary && !canIssueSaved)}
            >
              {savePrimary ? draftCopy.save : issueCopy.prepare}
            </Button>
          )}
        </div>
      )}
      {leaveGuard.destination && (
        <Dialog
          labelledBy="quote-leave-title"
          onClose={() => {
            setLeaveMessage("");
            leaveGuard.cancel();
          }}
          pending={pending}
        >
          <h2 id="quote-leave-title" tabIndex={-1}>
            {copy.leaveTitle}
          </h2>
          {leaveMessage && <p role="status">{leaveMessage}</p>}
          {validation.incomplete > 0 && (
            <p role="status">{copy.incomplete.replace("{count}", String(validation.incomplete))}</p>
          )}
          {validation.malformed && <p role="status">{copy.malformed}</p>}
          <div className={`${ui.actions} ${styles.leaveActions}`}>
            <Button variant="primary" disabled={pending} onClick={() => save(leaveGuard.leave)}>
              {draftCopy.save}
            </Button>
            <Button disabled={pending} onClick={leaveGuard.leave}>
              {copy.leaveWithoutSaving}
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setLeaveMessage("");
                leaveGuard.cancel();
              }}
            >
              {copy.cancel}
            </Button>
          </div>
        </Dialog>
      )}
      {evidence && (
        <EvidencePanel
          closed={view.job.stage === "COMPLETE"}
          locale={locale}
          outcome={evidence.outcome}
          selection={evidence.selection}
          onClose={() => setEvidence(null)}
          onNavigate={(selection) => sources(evidence.categoryId, selection)}
        />
      )}
    </section>
  );
}
