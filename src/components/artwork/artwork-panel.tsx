"use client";
import { screenDateTime } from "@/modules/localization/screen-format";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { screenFileSize, screenFileType } from "@/modules/localization/screen-format";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { Upload } from "tus-js-client";
import { artworkAction } from "@/app/[locale]/projects/[projectKey]/artwork/actions";
import type { ArtworkView } from "@/repositories/ports/artwork-repository";
import type { Locale } from "@/modules/localization/config";
import { artworkApproval } from "@/modules/trade-templates/domain/template";
import { artworkCopy } from "@/modules/artwork/domain/copy";
import ui from "@/components/ui/ui.module.css";
import styles from "./artwork.module.css";
export function ArtworkPanel({
  view,
  locale,
  timezone = "Asia/Taipei",
  maxBytes,
  storageConfigured = true,
}: {
  view: ArtworkView;
  locale: Locale;
  timezone?: string;
  maxBytes: number;
  storageConfigured?: boolean;
}) {
  const artworkDate = (value: string) => screenDateTime(value, timezone);
  const words = useCompanyWords();
  const text = words(artworkCopy, locale),
    policy = artworkApproval(view.template)!;
  const approvedLabel = locale === "zh-TW" ? policy.approvedZhTw : policy.approvedEn,
    blocked = locale === "zh-TW" ? policy.blockedZhTw : policy.blockedEn;
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [progress, setProgress] = useState<number | null>(null),
    [retry, setRetry] = useState(false),
    [resumable, setResumable] = useState(false),
    [finalizePending, setFinalizePending] = useState(false),
    [removeId, setRemoveId] = useState<string | null>(null),
    [unapprove, setUnapprove] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null),
    [chosen, setChosen] = useState("");
  const task = useRef<Upload | null>(null),
    xhr = useRef<XMLHttpRequest | null>(null),
    pending = useRef<string | null>(null),
    cancelled = useRef(false),
    generation = useRef(0),
    retryFinalize = useRef<(() => Promise<void>) | null>(null),
    operationKeys = useRef(new Map<string, string>());
  useEffect(
    () => () => {
      generation.current++;
      cancelled.current = true;
      xhr.current?.abort();
      void task.current?.abort().catch(() => undefined);
    },
    [],
  );
  async function action(operation: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMessage("");
    const operationIdentity = JSON.stringify([operation, extra]);
    const key = operationKeys.current.get(operationIdentity) ?? crypto.randomUUID();
    operationKeys.current.set(operationIdentity, key);
    try {
      const r = await artworkAction(locale, view.reference, {
        operation,
        idempotencyKey: key,
        ...extra,
      });
      if (r.kind === "DOWNLOAD") window.open(r.url, "_blank", "noopener,noreferrer");
      else if (r.kind === "SAVED") {
        operationKeys.current.delete(operationIdentity);
        setMessage(text.saved);
        router.refresh();
      } else setMessage(r.kind === "INCOMPLETE" ? text.incomplete : text.failed);
      return r;
    } catch {
      setMessage(text.failed);
      return { kind: "UNAVAILABLE" as const };
    } finally {
      setBusy(false);
    }
  }
  async function upload(file: File) {
    if (file.size > maxBytes || !file.size) {
      setMessage(text.size.replace("{n}", String(maxBytes / 1048576)));
      return;
    }
    setChosen(file.name);
    const attempt = ++generation.current;
    setBusy(true);
    setRetry(false);
    setFinalizePending(false);
    setMessage("");
    setProgress(0);
    const useTus = file.size > 6 * 1024 * 1024;
    setResumable(useTus);
    cancelled.current = false;
    const grant = await artworkAction(locale, view.reference, {
      operation: "prepare",
      fileName: file.name,
      sizeBytes: file.size,
      mimeType: file.type,
      idempotencyKey: crypto.randomUUID(),
    }).catch(() => ({ kind: "UNAVAILABLE" as const }));
    if (attempt !== generation.current) {
      if (grant.kind === "UPLOAD")
        await artworkAction(locale, view.reference, {
          operation: "cancel",
          versionId: grant.versionId,
          idempotencyKey: crypto.randomUUID(),
        }).catch(() => undefined);
      return;
    }
    if (grant.kind !== "UPLOAD") {
      setChosen("");
      setMessage(text.failed);
      setBusy(false);
      return;
    }
    pending.current = grant.versionId;
    const done = async () => {
      if (cancelled.current || attempt !== generation.current) return;
      const result = await action("complete", { versionId: grant.versionId });
      if (result.kind !== "SAVED") {
        setRetry(true);
        setFinalizePending(true);
        return;
      }
      setFinalizePending(false);
      setChosen("");
      setProgress(null);
      setRetry(false);
      pending.current = null;
    };
    retryFinalize.current = done;
    const failed = () => {
      if (cancelled.current || attempt !== generation.current) return;
      if (!useTus) setChosen("");
      setMessage(text.incomplete);
      setBusy(false);
      setRetry(true);
    };
    if (useTus) {
      const transfer = new Upload(file, {
        endpoint: grant.tusEndpoint,
        headers: { "x-signature": grant.token },
        metadata: {
          bucketName: grant.bucket,
          objectName: grant.path,
          contentType: file.type || "application/octet-stream",
          cacheControl: "0",
        },
        chunkSize: 6 * 1024 * 1024,
        retryDelays: [0, 1000, 3000, 5000],
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        storeFingerprintForResuming: false,
        onProgress: (n, total) => {
          if (attempt === generation.current) setProgress(Math.round((n / total) * 100));
        },
        onError: failed,
        onSuccess: () => void done(),
      });
      task.current = transfer;
      transfer.start();
    } else {
      const send = () => {
        const req = new XMLHttpRequest();
        xhr.current = req;
        req.open("PUT", grant.url);
        req.setRequestHeader("content-type", file.type || "application/octet-stream");
        req.timeout = 120000;
        req.upload.onprogress = (e) => {
          if (attempt === generation.current && e.lengthComputable)
            setProgress(Math.round((e.loaded / e.total) * 100));
        };
        req.onerror = failed;
        req.ontimeout = failed;
        req.onload = () => {
          if (req.status >= 200 && req.status < 300) void done();
          else failed();
        };
        req.send(file);
      };
      task.current = null;
      send();
    }
  }
  async function cancel() {
    generation.current++;
    setChosen("");
    cancelled.current = true;
    setBusy(true);
    const cancelledVersion = pending.current;
    pending.current = null;
    xhr.current?.abort();
    await task.current?.abort(true).catch(() => undefined);
    if (cancelledVersion) await action("cancel", { versionId: cancelledVersion });
    pending.current = null;
    setBusy(false);
    setRetry(false);
    setProgress(null);
  }
  const removal =
    view.canRemove &&
    view.versions.find(
      (v) =>
        v.id === removeId && v.objectPath && !v.approved && !v.removedAt && !v.removalRequestedAt,
    );
  const current = view.versions.find((v) => v.approved && !v.removedAt && !v.removalRequestedAt);
  return (
    <section className={`${ui.page} ${ui.listPage}`} aria-labelledby="artwork-title">
      <SectionHeading id="artwork-title">{text.title}</SectionHeading>
      <div className={`${styles.statuses} ${ui.panel} ${ui.panelBody}`}>
        <div>
          <h3>{text.artwork}</h3>
          <Badge
            tone={current ? "positive" : "warning"}
            label={current ? `v${current.versionNumber} · ${current.fileName}` : text.pending}
          />
        </div>
        <div>
          <h3>{text.production}</h3>
          <Badge
            tone={current ? "positive" : "danger"}
            label={current ? (locale === "zh-TW" ? policy.readyZhTw : policy.readyEn) : blocked}
          />
          {!current && <p>{text.noFile}</p>}
        </div>
        <a
          className={`${ui.button} ${ui.secondary}`}
          href={`/${locale}/projects/${encodeURIComponent(view.reference)}/ticket`}
        >
          {text.ticket}
        </a>
      </div>
      {!storageConfigured && <p role="status">{text.storageNotConfigured}</p>}
      <p role="status" className={message ? undefined : ui.srOnly}>
        {message}
      </p>
      {!view.versions.length && <EmptyState title={text.empty} />}
      <ol className={styles.versions}>
        {view.versions.map((v) => (
          <li key={v.id}>
            <h3>
              v{v.versionNumber} · {v.fileName}
            </h3>
            <p>
              {v.externalUrl
                ? new URL(v.externalUrl).host
                : `${screenFileType(v.mimeType, v.fileName)} · ${screenFileSize(v.sizeBytes)}`}
            </p>
            <p>
              {text.uploadedBy}
              {locale === "zh-TW" ? "：" : ": "}
              {v.uploadedBy} · {artworkDate(v.createdAt)}
            </p>
            {!v.approved && !v.removedAt && !v.removalRequestedAt && (
              <Badge tone="warning" label={text.pending} />
            )}
            {v.approved && (
              <p>
                <Badge tone="positive" label={approvedLabel} /> · {v.approvedBy} ·{" "}
                {v.approvedAt && artworkDate(v.approvedAt)}
              </p>
            )}
            {v.externalUrl && <p>{text.external}</p>}
            {v.removedAt || v.removalRequestedAt ? (
              <>
                <Badge tone="neutral" label={v.removedAt ? text.removed : text.removing} />
                {!v.removedAt && view.canRemove && (
                  <button
                    className={`${ui.button} ${ui.danger}`}
                    disabled={busy}
                    onClick={() => void action("remove", { versionId: v.id })}
                  >
                    {text.remove}
                  </button>
                )}
              </>
            ) : (
              <div className={styles.buttons}>
                {v.externalUrl ? (
                  <a
                    className={`${ui.button} ${ui.secondary}`}
                    href={v.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {text.view}
                  </a>
                ) : (
                  <button
                    className={`${ui.button} ${ui.secondary}`}
                    disabled={busy}
                    onClick={() => void action("download", { versionId: v.id })}
                  >
                    {text.view}
                  </button>
                )}
                {view.canWrite && (
                  <button
                    className={`${ui.button} ${v.approved ? ui.secondary : ui.outline}`}
                    disabled={busy}
                    onClick={() => {
                      if (v.approved) {
                        setMessage("");
                        setUnapprove(v.id);
                      } else void action("approve", { versionId: v.id });
                    }}
                  >
                    {v.approved ? text.unapprove : approvedLabel}
                  </button>
                )}
                {view.canRemove && !v.approved && v.objectPath && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    className={`${ui.button} ${ui.danger}`}
                    disabled={busy}
                    onClick={() => {
                      setMessage("");
                      setRemoveId(v.id);
                    }}
                  >
                    {text.remove}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {view.canWrite && (
        <div className={`${styles.add} ${ui.panel} ${ui.panelBody}`}>
          <div className={`${styles.upload} ${ui.formWidth}`}>
            <button
              type="button"
              className={`${ui.button} ${ui.secondary}`}
              disabled={busy || !storageConfigured}
              onClick={() => picker.current?.click()}
            >
              {text.upload}
            </button>
            <span>{text.size.replace("{n}", String(maxBytes / 1048576))}</span>
            <input
              type="file"
              hidden
              ref={picker}
              aria-label={text.choose}
              disabled={busy || !storageConfigured}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void upload(file);
                }
                e.target.value = "";
              }}
            />
            {chosen && <span role="status">{chosen}</span>}
            {progress !== null && (
              <div>
                <progress max={100} value={progress} aria-label={text.upload} />
                <span>{progress}%</span>
                <button type="button" className={ui.button} onClick={() => void cancel()}>
                  {text.cancel}
                </button>
                {retry && (resumable || finalizePending) && (
                  <button
                    type="button"
                    className={ui.button}
                    onClick={() => {
                      setBusy(true);
                      setRetry(false);
                      if (finalizePending) void retryFinalize.current?.();
                      else task.current?.start();
                    }}
                  >
                    {text.resume}
                  </button>
                )}
              </div>
            )}
          </div>
          <details>
            <summary>{text.cloud}</summary>
            <form
              id="artwork-link"
              className={`${styles.linkForm} ${ui.formWidth}`}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void action("link", { fileName: f.get("name"), externalUrl: f.get("url") });
              }}
            >
              <label>
                {text.name}
                <input className={ui.input} name="name" required maxLength={200} />
              </label>
              <label>
                {text.url} <span className={ui.hint}>{text.urlHint}</span>
                <input
                  className={ui.input}
                  name="url"
                  type="url"
                  required
                  maxLength={2048}
                  pattern="https://.*"
                />
              </label>
              <button className={`${ui.button} ${ui.secondary}`} disabled={busy}>
                {text.link}
              </button>
            </form>
          </details>
        </div>
      )}
      {removal && (
        <Dialog
          labelledBy="remove-title"
          describedBy="remove-version remove-warning"
          pending={busy}
          onClose={() => setRemoveId(null)}
          resolveInitialFocus={(panel) => panel.querySelector<HTMLButtonElement>("[data-cancel]")}
        >
          <div className={styles.removal}>
            <h2 id="remove-title">{text.removeTitle}</h2>
            <strong id="remove-version">
              v{removal.versionNumber} · {removal.fileName}
            </strong>
            <p id="remove-warning">{text.removeWarning}</p>
            {message && <p role="alert">{message}</p>}
            <div className={ui.actions}>
              <button
                type="button"
                className={`${ui.button} ${ui.danger}`}
                disabled={busy}
                onClick={() =>
                  void action("remove", { versionId: removal.id }).then((result) => {
                    if (result.kind === "SAVED") setRemoveId(null);
                  })
                }
              >
                {text.remove}
              </button>
              <button
                type="button"
                data-cancel
                className={`${ui.button} ${ui.secondary}`}
                disabled={busy}
                onClick={() => setRemoveId(null)}
              >
                {text.cancel}
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {view.canWrite && current && current.id === unapprove && (
        <Dialog
          labelledBy="unapprove-title"
          describedBy="unapprove-version"
          onClose={() => setUnapprove(null)}
          pending={busy}
          resolveInitialFocus={(panel) => panel.querySelector("textarea")}
        >
          <form
            className={styles.removal}
            onSubmit={(e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason");
              void action("unapprove", { versionId: unapprove, reason }).then((r) => {
                if (r?.kind === "SAVED") setUnapprove(null);
              });
            }}
          >
            <h2 id="unapprove-title">{text.unapproveTitle}</h2>
            <strong id="unapprove-version">
              v{current.versionNumber} · {current.fileName}
            </strong>
            {["CONSTRUCTION", "HANDOVER"].includes(view.stage) && (
              <p>
                {text.productionWarning
                  .replace(
                    "{stage}",
                    locale === "zh-TW"
                      ? view.template.stages.find((s) => s.key === "work")!.labelZhTw
                      : view.template.stages.find((s) => s.key === "work")!.labelEn,
                  )
                  .replace("{blocked}", blocked)}
              </p>
            )}
            <Field
              as="textarea"
              id="unapprove-reason"
              label={text.reason}
              name="reason"
              required
              maxLength={1000}
            />
            {message && <p role="alert">{message}</p>}
            <div className={ui.actions}>
              <button type="submit" className={`${ui.button} ${ui.secondary}`} disabled={busy}>
                {text.unapprove}
              </button>
              <button
                type="button"
                className={`${ui.button} ${ui.secondary}`}
                disabled={busy}
                onClick={() => setUnapprove(null)}
              >
                {text.close}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
