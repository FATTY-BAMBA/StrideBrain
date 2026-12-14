"use client";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { navigateIdentity } from "./navigate-identity";
import type { Route } from "next";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { changePerson } from "@/app/[locale]/settings/people/actions";
import {
  PEOPLE_ROLES,
  assignmentOptions,
  assignmentsForRole,
  type PeopleChange,
} from "@/modules/people/domain/policy";
import type { Locale } from "@/modules/localization/config";
import type { Role } from "@/modules/runtime-context/contracts";
import {
  peopleCopy,
  roleLabel,
  roleDescription,
  peopleConfirmation,
} from "@/modules/localization/people";
import { Field } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { RowList, RecordRow } from "@/components/ui/row-list";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import ui from "@/components/ui/ui.module.css";
import styles from "./sign-in.module.css";
export type PersonRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  invitationStatus: string;
  invitationEmailStatus: string;
  assignments: NonNullable<PeopleChange["assignments"]>;
};
type Job = { id: string; name: string; nameEn?: string; nameZhTw?: string; stage?: string };
type Receipt = {
  kind: string;
  membershipId?: string;
  operation: PeopleChange["operation"];
  name: string;
};
function signIn(locale: Locale): Route {
  return `/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/settings/people`)}` as Route;
}

function resultText(c: ReturnType<typeof peopleCopy>, result: Receipt) {
  const key =
    result.operation === "invite"
      ? result.kind === "MAIL_FAILED"
        ? "invitedFailed"
        : "invitedSent"
      : result.operation === "resend"
        ? result.kind === "MAIL_FAILED"
          ? "resendFailed"
          : "resent"
        : result.operation === "deactivate"
          ? "deactivatedName"
          : result.operation === "reactivate"
            ? "reactivatedName"
            : result.operation === "cancel"
              ? "cancelledName"
              : "savedName";
  return c[key].replace("{name}", result.name);
}
function problemText(c: ReturnType<typeof peopleCopy>, kind: string) {
  return kind === "LAST_OWNER"
    ? c.lastOwner
    : kind === "SELF_DEACTIVATION"
      ? c.self
      : kind === "ORGANIZATION_LIMITED"
        ? c.organizationLimited
        : kind === "LIMITED"
          ? c.limited
          : kind === "INVALID"
            ? c.failed
            : c.stale;
}
export function PeopleForm({
  locale,
  person,
  jobs,
  own,
  onClose,
  onSaved,
  onChangeStart,
}: {
  locale: Locale;
  person?: PersonRow | undefined;
  own: boolean;
  onClose: () => void;
  jobs: Job[];
  onSaved?: (receipt: Receipt) => void;
  onChangeStart?: () => void;
}) {
  const words = useCompanyWords();
  const c = words(peopleCopy, locale),
    router = useRouter();
  const [confirmation, setConfirmation] = useState<"deactivate" | "cancel" | null>(null);
  const [role, setRole] = useState<Role>(person?.role ?? "VIEWER");
  const [active, setActive] = useState<PeopleChange["operation"] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [assignments, setAssignments] = useState(
    assignmentsForRole(person?.role ?? "VIEWER", person?.assignments ?? []),
  );
  const [initialIds] = useState(() => new Set(person?.assignments.map((a) => a.projectId) ?? []));
  const pending = useRef(false),
    retry = useRef<{ body: string; key: string } | null>(null),
    bodyRef = useRef<HTMLDivElement>(null);
  const busy = active !== null,
    options = assignmentOptions(role);
  useEffect(() => {
    if (!error) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    if (error === "DUPLICATE")
      bodyRef.current?.querySelector<HTMLInputElement>("#person-email")?.focus();
  }, [error]);
  async function send(input: Omit<PeopleChange, "idempotencyKey">) {
    if (pending.current) return;
    pending.current = true;
    setActive(input.operation);
    setError("");
    onChangeStart?.();
    const body = JSON.stringify(input);
    if (retry.current?.body !== body) retry.current = { body, key: crypto.randomUUID() };
    try {
      const result = await changePerson({ ...input, idempotencyKey: retry.current.key });
      if (result.kind === "SIGNED_OUT") {
        navigateIdentity(signIn(locale));
        return;
      }
      if (result.kind === "SUCCESS" || result.kind === "MAIL_FAILED") {
        retry.current = null;
        onSaved?.({
          ...result,
          operation: input.operation,
          name: input.name ?? person?.name ?? "",
        });
        router.refresh();
        onClose();
      } else setError(result.kind);
    } catch {
      setError("STALE");
    } finally {
      pending.current = false;
      setActive(null);
    }
  }
  const matched = jobs.filter(
    (j) =>
      !query.trim() ||
      [j.name, j.nameEn, j.nameZhTw].some((n) =>
        n?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      ),
  );
  const first = matched.filter((j) => initialIds.has(j.id)),
    open = matched.filter((j) => !initialIds.has(j.id) && j.stage !== "COMPLETE"),
    completed = matched.filter((j) => !initialIds.has(j.id) && j.stage === "COMPLETE");
  function jobRow(job: Job) {
    const assigned = assignments.find((a) => a.projectId === job.id);
    return (
      <div className={styles.job} key={job.id}>
        <label>
          <input
            type="checkbox"
            checked={!!assigned}
            onChange={(e) =>
              setAssignments((current) =>
                e.target.checked
                  ? [
                      ...current,
                      { projectId: job.id, canReadActuals: false, canCreateAction: false },
                    ]
                  : current.filter((a) => a.projectId !== job.id),
              )
            }
          />
          {job.name}
        </label>
        {assigned && options.canReadActuals && (
          <label>
            <input
              type="checkbox"
              aria-label={`${job.name} · ${c.actuals}`}
              checked={assigned.canReadActuals}
              onChange={(e) =>
                setAssignments((current) =>
                  current.map((a) =>
                    a.projectId === job.id ? { ...a, canReadActuals: e.target.checked } : a,
                  ),
                )
              }
            />
            {c.actuals}
          </label>
        )}
        {assigned && options.canCreateAction && (
          <label>
            <input
              type="checkbox"
              aria-label={`${job.name} · ${c.action}`}
              checked={assigned.canCreateAction}
              onChange={(e) =>
                setAssignments((current) =>
                  current.map((a) =>
                    a.projectId === job.id ? { ...a, canCreateAction: e.target.checked } : a,
                  ),
                )
              }
            />
            {c.action}
          </label>
        )}
      </div>
    );
  }
  const stale =
    error &&
    ![
      "DUPLICATE",
      "INVALID",
      "LAST_OWNER",
      "SELF_DEACTIVATION",
      "ORGANIZATION_LIMITED",
      "LIMITED",
    ].includes(error);
  return (
    <Dialog
      labelledBy="person-dialog-title"
      pending={busy}
      onClose={onClose}
      focusKey={confirmation ?? "edit"}
      className={styles.peopleDialog}
    >
      <form
        className={styles.peopleLayout}
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmation && person) {
            void send({ operation: confirmation, membershipId: person.id });
            return;
          }
          const form = new FormData(e.currentTarget);
          void send(
            person
              ? {
                  operation: "update",
                  membershipId: person.id,
                  name: String(form.get("name")),
                  role,
                  assignments,
                }
              : {
                  operation: "invite",
                  name: String(form.get("name")),
                  email: String(form.get("email")),
                  role,
                  assignments,
                },
          );
        }}
      >
        <h2 className={styles.peopleTitle} id="person-dialog-title" tabIndex={-1}>
          {confirmation && person
            ? peopleConfirmation(locale, confirmation, person.name)
            : (person?.name ?? c.invite)}
        </h2>
        <div className={`${styles.peopleBody} ${styles.form}`} ref={bodyRef}>
          {error && error !== "DUPLICATE" && (
            <Notice tone="error">
              <div className={styles.actions}>
                <span>{problemText(c, error)}</span>
                {stale && <Button onClick={() => window.location.reload()}>{c.reload}</Button>}
              </div>
            </Notice>
          )}
          {!confirmation && (
            <>
              <Field
                id="person-name"
                label={c.name}
                name="name"
                defaultValue={person?.name ?? ""}
                maxLength={160}
                required
                disabled={busy}
              />
              {person ? (
                <div>
                  <span className={styles.muted}>{c.email}</span>
                  <p>{person.email}</p>
                </div>
              ) : (
                <Field
                  id="person-email"
                  label={c.email}
                  name="email"
                  type="email"
                  maxLength={254}
                  required
                  disabled={busy}
                  {...(error === "DUPLICATE" ? { error: c.duplicateEmail } : {})}
                />
              )}
              <Field
                as="select"
                id="person-role"
                label={c.role}
                hint={words(roleDescription, locale, role)}
                value={role}
                disabled={busy}
                onChange={(e) => {
                  const next = e.target.value as Role;
                  setRole(next);
                  setAssignments((current) => assignmentsForRole(next, current));
                }}
              >
                {PEOPLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(locale, r)}
                  </option>
                ))}
              </Field>
              {person?.invitationStatus === "INVITED" && (
                <div className={styles.actions}>
                  <span>
                    {c.invited} ·{" "}
                    {person.invitationEmailStatus === "SENT"
                      ? c.invitedSent.replace("{name}", person.name)
                      : c.mailNotSent}
                  </span>
                  <Button
                    variant="quiet"
                    disabled={busy}
                    onClick={() => void send({ operation: "resend", membershipId: person.id })}
                  >
                    {active === "resend" ? c.busy : c.resend}
                  </Button>
                </div>
              )}
              {role === "ORGANIZATION_ADMIN" ? (
                <p>{c.allJobs}</p>
              ) : (
                <>
                  {assignments.length === 0 && <Notice tone="warning">{c.noJobs}</Notice>}
                  <div className={styles.actions}>
                    <strong>{c.jobs}</strong>
                    <span>{c.selectedJobs.replace("{n}", String(assignments.length))}</span>
                  </div>
                  {jobs.length > 8 && (
                    <Field
                      id="job-search"
                      label={c.searchJobs}
                      type="search"
                      value={query}
                      disabled={busy}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  )}
                  <fieldset className={styles.jobs} disabled={busy}>
                    <legend className={ui.srOnly}>{c.jobs}</legend>
                    {first.map(jobRow)}
                    {open.map(jobRow)}
                    {completed.length > 0 && (
                      <details open={query.trim() ? true : undefined}>
                        <summary>
                          {c.completedJobs.replace("{n}", String(completed.length))}
                        </summary>
                        <div className={styles.form}>{completed.map(jobRow)}</div>
                      </details>
                    )}
                    {matched.length === 0 && <p>{c.noMatch}</p>}
                  </fieldset>
                </>
              )}
            </>
          )}
        </div>
        <div className={styles.peopleFooter}>
          <Button type="submit" variant={confirmation ? "danger" : "primary"} disabled={busy}>
            {active === "invite" ||
            active === "update" ||
            (confirmation !== null && active === confirmation)
              ? c.busy
              : confirmation
                ? c[confirmation]
                : person
                  ? c.save
                  : c.invite}
          </Button>
          <Button
            disabled={busy}
            onClick={() => (confirmation ? setConfirmation(null) : onClose())}
          >
            {c.close}
          </Button>
          {!confirmation && person && !own && (
            <Button
              className={styles.dangerEnd}
              variant={
                person.invitationStatus === "INVITED" || person.active ? "danger" : "secondary"
              }
              disabled={busy}
              onClick={() =>
                person.invitationStatus === "INVITED"
                  ? setConfirmation("cancel")
                  : person.active
                    ? setConfirmation("deactivate")
                    : void send({ operation: "reactivate", membershipId: person.id })
              }
            >
              {active === "reactivate"
                ? c.busy
                : person.invitationStatus === "INVITED"
                  ? c.cancel
                  : person.active
                    ? c.deactivate
                    : c.reactivate}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
export function PeopleList({
  locale,
  people,
  jobs,
  actorMembershipId,
}: {
  locale: Locale;
  people: PersonRow[];
  jobs: Job[];
  actorMembershipId: string;
}) {
  const words = useCompanyWords();
  const c = words(peopleCopy, locale),
    router = useRouter();
  const [selected, setSelected] = useState<string | null>(null),
    [notice, setNotice] = useState<Receipt | null>(null),
    [problem, setProblem] = useState(""),
    [active, setActive] = useState<string | null>(null);
  const pending = useRef(false);
  const person = people.find((p) => p.id === selected);
  const clear = () => {
    setNotice(null);
    setProblem("");
  };
  async function resend(id: string, name: string) {
    if (pending.current) return;
    pending.current = true;
    clear();
    setActive(id);
    try {
      const result = await changePerson({
        operation: "resend",
        membershipId: id,
        idempotencyKey: crypto.randomUUID(),
      });
      if (result.kind === "SIGNED_OUT") {
        navigateIdentity(signIn(locale));
        return;
      }
      if (result.kind === "SUCCESS" || result.kind === "MAIL_FAILED") {
        setNotice({ ...result, operation: "resend", name });
        router.refresh();
      } else setProblem(result.kind);
    } catch {
      setProblem("STALE");
    } finally {
      pending.current = false;
      setActive(null);
    }
  }
  return (
    <>
      <PageHeader
        title={c.title}
        context={<Link href={`/${locale}/settings`}>{locale === "en" ? "Settings" : "設定"}</Link>}
        actions={
          <Button variant="primary" onClick={() => setSelected("invite")}>
            {c.invite}
          </Button>
        }
      />
      {notice && (
        <Notice tone={notice.kind === "MAIL_FAILED" ? "warning" : "information"}>
          <div className={styles.actions}>
            <span>{resultText(c, notice)}</span>
            {notice.kind === "MAIL_FAILED" && notice.membershipId && (
              <Button
                disabled={active !== null}
                onClick={() => void resend(notice.membershipId!, notice.name)}
              >
                {active === notice.membershipId ? c.busy : c.resend}
              </Button>
            )}
          </div>
        </Notice>
      )}
      {problem && (
        <Notice tone="warning">
          <div className={styles.actions}>
            <span>{problemText(c, problem)}</span>
            {["STALE", "UNAVAILABLE", "DENIED"].includes(problem) && (
              <Button onClick={() => window.location.reload()}>{c.reload}</Button>
            )}
          </div>
        </Notice>
      )}
      <RowList>
        {people.map((row) => (
          <RecordRow
            key={row.id}
            name={
              <button className={styles.personName} onClick={() => setSelected(row.id)}>
                {row.name}
              </button>
            }
            action={
              row.invitationStatus === "INVITED" ? (
                <Button
                  variant="quiet"
                  disabled={active !== null}
                  onClick={() => void resend(row.id, row.name)}
                >
                  {active === row.id ? c.busy : c.resend}
                </Button>
              ) : undefined
            }
          >
            <p className={styles.email}>{row.email}</p>
            <div className={styles.meta}>
              <span>{roleLabel(locale, row.role)}</span>
              <Badge
                tone={
                  !row.active
                    ? "neutral"
                    : row.invitationStatus === "INVITED"
                      ? "information"
                      : "positive"
                }
                label={
                  !row.active
                    ? c.deactivated
                    : row.invitationStatus === "INVITED"
                      ? c.invited
                      : c.joined
                }
              />
              {row.invitationStatus === "INVITED" && row.invitationEmailStatus !== "SENT" && (
                <span className={`${ui.badge} ${ui.warning}`}>{c.mailNotSent}</span>
              )}
            </div>
          </RecordRow>
        ))}
      </RowList>
      {selected && (selected === "invite" || person) && (
        <PeopleForm
          key={selected}
          locale={locale}
          jobs={jobs}
          person={person}
          own={person?.id === actorMembershipId}
          onChangeStart={clear}
          onSaved={setNotice}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
