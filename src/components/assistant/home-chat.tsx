"use client";
import { useJobConversation } from "./job-chat-state";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { templateCopy, type TradeTemplate } from "@/modules/trade-templates/domain/template";
import Link from "next/link";
import { homeV2Copy } from "@/modules/localization/home-v2";
import { Button } from "@/components/ui/button";
import ui from "@/components/ui/ui.module.css";
import { AnswerText } from "./answer-text";
import { assistantCopy } from "@/modules/localization/assistant";
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { askHomeAction } from "@/app/[locale]/home-chat-actions";
import { initialHomeChatState } from "@/modules/home-intelligence/chat-contracts";
import type { Locale } from "@/modules/localization/config";
import styles from "../demo-value/home-chat.module.css";
import type { HomeChatTurn } from "@/modules/home-intelligence/chat-contracts";
import type { JobDraftActionState } from "@/modules/assistant/application/job-draft-action-state";
import { draftJobFromHome } from "@/app/[locale]/job-draft-actions";
import { jobDraftCopy, jobDraftMessage } from "@/modules/localization/job-draft";
import { NewJobForm } from "@/components/projects/new-job-form";

type HomeChatProps = {
  locale: Locale;
  template?: TradeTemplate | undefined;
  projectKey?: string | undefined;
  canDraftJob?: boolean;
  canReadQuote?: boolean;
  quoteHasUnsavedChanges?: boolean;
  /** Omitted on Home; only the job panel has a bounded, scrolling thread. */
  jobPanelOpen?: boolean;
  variant?: "home";
  examples?: readonly string[];
};
export function HomeChat(props: HomeChatProps) {
  const [generation, setGeneration] = useState(0);
  return (
    <HomeChatSession
      {...props}
      key={generation}
      focusComposer={generation > 0}
      onClear={() => setGeneration((value) => value + 1)}
    />
  );
}
function HomeChatSession({
  locale,
  template,
  projectKey,
  canDraftJob = false,
  canReadQuote = false,
  quoteHasUnsavedChanges = false,
  jobPanelOpen,
  variant,
  examples = [],
  onClear,
  focusComposer,
}: HomeChatProps & { onClear: () => void; focusComposer: boolean }) {
  const home = variant === "home";
  const catalog = template ? { tradeTemplate: template } : undefined;
  const words = useCompanyWords(catalog);
  const homeCopy = words(homeV2Copy, locale);
  const id = useId(),
    formRef = useRef<HTMLFormElement>(null),
    threadRef = useRef<HTMLDivElement>(null);
  const [openDraft, setOpenDraft] = useState<string | null>(null);
  const localReply = useActionState(askHomeAction, initialHomeChatState);
  const sharedConversation = useJobConversation();
  const conversation = projectKey ? sharedConversation : null;
  const [state, action, asking] = conversation?.reply ?? localReply;
  const [drafting, startDraft] = useTransition();
  const [resending, startResend] = useTransition();
  const pending = asking || drafting || resending;
  type DraftTurn = HomeChatTurn & { draftResult?: JobDraftActionState; draftRequest?: string };
  const [draftTurns, setDraftTurns] = useState<readonly DraftTurn[]>([]);
  // Drafts stay in this client component, never in the question action's history.
  const turns: readonly DraftTurn[] = [...state.turns, ...draftTurns].sort(
    (a, b) => (Number(a.id.split("-").at(-1)) || 0) - (Number(b.id.split("-").at(-1)) || 0),
  );
  useEffect(() => {
    if (focusComposer) formRef.current?.querySelector("textarea")?.focus();
  }, [focusComposer]);
  const latestTurnId = turns.at(-1)?.id;
  useEffect(() => {
    if (jobPanelOpen && threadRef.current) {
      // Scroll only this region, without moving keyboard focus or the page.
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [jobPanelOpen, latestTurnId, pending]);
  function handleDraftAction(data: FormData) {
    const text = data.get("message");
    if (typeof text !== "string" || !text.trim() || text.length > 280) return;
    const now = Date.now();
    setDraftTurns((current) => [...current, { id: `draft-user-${now}`, role: "user", text }]);
    startDraft(async () => {
      let result: JobDraftActionState;
      try {
        result = await draftJobFromHome(locale, text);
      } catch {
        result = { outcome: { kind: "UNAVAILABLE", reason: "UNAVAILABLE" } };
      }
      const draftId = `draft-assistant-${Date.now()}`;
      if (result.form) setOpenDraft(draftId);
      setDraftTurns((current) => [
        ...current,
        {
          id: draftId,
          role: "assistant",
          text: jobDraftMessage(locale, result.outcome, result.form?.catalog),
          draftResult: result,
          draftRequest: text,
        },
      ]);
    });
  }
  const copy = templateCopy(
    locale === "zh-TW"
      ? {
          label: "詢問 StrideBrain",
          thread: "此專案的對話",
          placeholder: projectKey
            ? canReadQuote
              ? "這個專案的報價狀態如何？"
              : "這個專案目前在哪個階段？"
            : "我們以前做過旗艦店整修嗎？",
          savedDraft: "回答依據最後儲存的草稿。",
          send: "提問",
          thinking: "正在查找公司紀錄…",
        }
      : {
          label: "Ask StrideBrain",
          thread: "Conversation about this job",
          placeholder: projectKey
            ? canReadQuote
              ? "What is this job's quote status?"
              : "What stage is this job in?"
            : "Have we renovated a flagship store before?",
          savedDraft: "Answers use the last saved draft.",
          send: "Ask",
          thinking: "Checking company records…",
        },
    locale,
    catalog,
  );

  return (
    <section className={`${styles.chat} ${home ? styles.homeChat : ""}`} aria-label={copy.label}>
      <div className={styles.labelRow}>
        <label className={styles.chatLabel} htmlFor={`${id}-message`}>
          {copy.label}
        </label>
        {home && turns.length > 0 && !pending && !openDraft ? (
          <Button variant="quiet" onClick={onClear}>
            {homeCopy.clear}
          </Button>
        ) : null}
      </div>
      <div
        ref={threadRef}
        className={
          jobPanelOpen === undefined
            ? styles.chatThread
            : `${styles.chatThread} ${styles.jobThread}`
        }
        aria-live="polite"
        role={jobPanelOpen === undefined ? undefined : "region"}
        aria-label={jobPanelOpen === undefined ? undefined : copy.thread}
        tabIndex={jobPanelOpen === undefined ? undefined : 0}
      >
        {turns.map((turn) => (
          <article
            className={
              turn.role === "user"
                ? styles.userMessage
                : turn.aiPresentation
                  ? `${styles.assistantMessage} ${styles.cardsMessage}`
                  : styles.assistantMessage
            }
            key={turn.id}
          >
            {turn.ai && (
              <small>
                {(
                  turn.aiPresentation
                    ? turn.aiPresentation.blocks.some((b) => b.kind === "CARD")
                    : turn.aiSources?.length
                )
                  ? words(assistantCopy, locale).label
                  : words(assistantCopy, locale).labelWithoutSources}
              </small>
            )}
            {turn.aiFallback && (
              <small role="status">{words(assistantCopy, locale).fallback}</small>
            )}
            {!turn.draftResult?.form ? (
              <AnswerText
                text={turn.text}
                facts={!!turn.ai && !!turn.aiSources?.length}
                presentation={turn.aiPresentation}
              />
            ) : null}
            {turn.draftResult?.form ? (
              <div className={styles.draftCard}>
                <button
                  type="button"
                  className={styles.draftToggle}
                  aria-expanded={openDraft === turn.id}
                  aria-controls={`${id}-${turn.id}`}
                  onClick={() => setOpenDraft(openDraft === turn.id ? null : turn.id)}
                >
                  {turn.draftRequest}
                </button>
                <div id={`${id}-${turn.id}`} hidden={openDraft !== turn.id}>
                  <p>{turn.text}</p>
                  <NewJobForm
                    locale={locale}
                    {...turn.draftResult.form}
                    initialDraft={
                      turn.draftResult.outcome.kind !== "UNAVAILABLE"
                        ? turn.draftResult.outcome.draft
                        : undefined
                    }
                    confirmDraft
                  />
                </div>
              </div>
            ) : null}
            {turn.aiSources?.length && !turn.aiPresentation ? (
              <ul aria-label={words(assistantCopy, locale).sources}>
                {turn.aiSources.map((source) => (
                  <li key={source.sourceId}>
                    <Link href={source.href}>{source.label}</Link>
                  </li>
                ))}
              </ul>
            ) : null}
            {turn.aiQuestionChips?.length ? (
              <ul className={styles.followUps}>
                {turn.aiQuestionChips.map((chip) => (
                  <li key={`${chip.confirmedProjectKey ?? ""}:${chip.label}`}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        const form = formRef.current;
                        if (!form) return;
                        const data = new FormData(form);
                        data.set("message", chip.question);
                        if (chip.confirmedProjectKey)
                          data.set("confirmedProjectKey", chip.confirmedProjectKey);
                        startResend(() => action(data));
                      }}
                    >
                      {chip.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {turn.aiFollowUps?.length ? (
              <ul className={styles.followUps}>
                {turn.aiFollowUps.map((question) => (
                  <li key={question}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        const form = formRef.current;
                        const field = form?.elements.namedItem("message");
                        if (field instanceof HTMLTextAreaElement) {
                          field.value = question;
                          conversation?.setMessage(question);
                          form?.requestSubmit();
                        }
                      }}
                    >
                      {question}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {turn.ai && (
              <Link href={`/${locale}/ai-data`}>{words(assistantCopy, locale).data}</Link>
            )}
            {turn.bullets?.length ? (
              <ul>
                {turn.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
            {turn.citations?.length ? (
              <section
                className={styles.chatSources}
                aria-label={
                  locale === "zh-TW" ? "此回答使用的來源" : "Sources used for this answer"
                }
              >
                <span className={styles.chatSourcesLabel}>
                  {locale === "zh-TW" ? "此回答使用的來源" : "Sources"}
                </span>
                <div className={styles.citationList}>
                  {turn.citations.map((citation) => (
                    <details className={styles.citation} key={citation.sourceKey}>
                      <summary>
                        <span className={styles.citationIndex}>[{citation.index}]</span>
                        <span>{citation.title}</span>
                      </summary>
                      <div className={styles.citationPreview}>
                        <div className={styles.citationMeta}>
                          <span>{citation.sourceType}</span>
                          {citation.project ? <span>{citation.project}</span> : null}
                          <span>{citation.authority}</span>
                        </div>
                        {citation.supportedValue ? (
                          <p className={styles.citationValue}>{citation.supportedValue}</p>
                        ) : null}
                        <dl className={styles.citationFields}>
                          {citation.preview.map((field) => (
                            <div key={`${field.label}-${field.value}`}>
                              <dt>{field.label}</dt>
                              <dd>{field.value}</dd>
                            </div>
                          ))}
                          <div>
                            <dt>{locale === "zh-TW" ? "來源位置" : "Location"}</dt>
                            <dd>{citation.locator}</dd>
                          </div>
                        </dl>
                        {citation.conditions.length ? (
                          <div className={styles.citationConditions}>
                            {citation.conditions.map((condition) => (
                              <span key={condition}>{condition}</span>
                            ))}
                          </div>
                        ) : null}
                        <Link className={styles.chatAction} href={citation.fullHref}>
                          {locale === "zh-TW" ? "開啟完整佐證" : "Open full evidence"}{" "}
                          <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            ) : null}
            {turn.action ? (
              <Link className={styles.chatAction} href={turn.action.href}>
                {turn.action.label} <span aria-hidden="true">→</span>
              </Link>
            ) : null}
          </article>
        ))}

        {pending ? (
          <p className={styles.thinking}>
            {drafting ? words(jobDraftCopy, locale).pending : copy.thinking}
          </p>
        ) : null}
      </div>

      <form
        ref={formRef}
        action={action}
        className={`${styles.chatComposer} ${home && canDraftJob ? styles.twoButtons : ""}`}
      >
        <input type="hidden" name="locale" value={locale} />
        {projectKey ? <input type="hidden" name="projectKey" value={projectKey} /> : null}
        {quoteHasUnsavedChanges && (
          <p role="status" className={styles.savedDraftNotice}>
            {copy.savedDraft}
          </p>
        )}
        <textarea
          {...(conversation
            ? {
                defaultValue: conversation.message,
                onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
                  conversation.setMessage(event.target.value),
              }
            : {})}
          id={`${id}-message`}
          name="message"
          placeholder={
            home && !projectKey
              ? canReadQuote
                ? homeCopy.placeholderQuote
                : homeCopy.placeholderProgress
              : copy.placeholder
          }
          rows={1}
          maxLength={280}
          disabled={pending}
          required
        />
        <div className={styles.composerButtons}>
          <button
            type="submit"
            className={home ? `${ui.button} ${ui.primary}` : undefined}
            disabled={pending}
          >
            {copy.send}
          </button>
          {canDraftJob ? (
            <button
              type="submit"
              className={home ? ui.button : undefined}
              formAction={handleDraftAction}
              disabled={pending}
            >
              {home ? homeCopy.turnIntoJob : words(jobDraftCopy, locale).create}
            </button>
          ) : null}
        </div>
      </form>
      {home && !turns.length && !pending && examples.length ? (
        <div className={styles.examples}>
          <span>{homeCopy.try}</span>
          <ul className={styles.followUps} aria-label={homeCopy.examples}>
            {examples.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  onClick={() => {
                    const form = formRef.current;
                    const field = form?.elements.namedItem("message");
                    if (field instanceof HTMLTextAreaElement) {
                      field.value = question;
                      conversation?.setMessage(question);
                      form?.requestSubmit();
                    }
                  }}
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
