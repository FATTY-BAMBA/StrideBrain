"use client";
import { screenDateTime } from "@/modules/localization/screen-format";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { labelColon } from "@/modules/localization/punctuation";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import type { ArtworkView } from "@/repositories/ports/artwork-repository";
import type { Locale } from "@/modules/localization/config";
import { artworkApproval, visibleTemplateValues } from "@/modules/trade-templates/domain/template";
import { artworkCopy } from "@/modules/artwork/domain/copy";
import { artworkAction } from "@/app/[locale]/projects/[projectKey]/artwork/actions";
import { useState } from "react";
import styles from "./artwork.module.css";
import ui from "@/components/ui/ui.module.css";
export function ProductionTicket({
  view,
  locale,
  timezone = "Asia/Taipei",
}: {
  view: ArtworkView;
  locale: Locale;
  timezone?: string;
}) {
  const artworkDate = (value: string) => screenDateTime(value, timezone);
  const words = useCompanyWords();
  const copy = words(artworkCopy, locale),
    p = artworkApproval(view.template)!,
    v = view.versions.find((v) => v.approved && !v.removedAt && !v.removalRequestedAt),
    [error, setError] = useState(false);
  return (
    <article className={`${ui.page} ${styles.ticket}`}>
      <PageHeader context={view.reference} title={`${copy.ticket} · ${view.reference}`} />
      <p>
        {copy.client}
        {labelColon(locale)}
        {view.clientName}
      </p>
      <dl>
        {visibleTemplateValues(view.template, view.values, locale).map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      {v ? (
        <section>
          <h2>
            <Badge tone="positive" label={locale === "zh-TW" ? p.approvedZhTw : p.approvedEn} />
          </h2>
          <strong>
            v{v.versionNumber} · {v.fileName}
          </strong>
          <p>
            {copy.approvedBy}
            {labelColon(locale)}
            {v.approvedBy} · {v.approvedAt && artworkDate(v.approvedAt)}
          </p>
          {v.externalUrl && (
            <p>
              {copy.external} · {new URL(v.externalUrl).host}
            </p>
          )}
          {v.externalUrl ? (
            <a className={ui.button} href={v.externalUrl} target="_blank" rel="noopener noreferrer">
              {copy.view}
            </a>
          ) : (
            <button
              className={ui.button}
              onClick={async () => {
                const r = await artworkAction(locale, view.reference, {
                  operation: "download",
                  versionId: v.id,
                });
                if (r.kind === "DOWNLOAD") window.open(r.url, "_blank", "noopener,noreferrer");
                else setError(true);
              }}
            >
              {copy.view}
            </button>
          )}
        </section>
      ) : (
        <h2>
          <Badge
            tone="danger"
            label={`${copy.noFile} — ${locale === "zh-TW" ? p.blockedZhTw : p.blockedEn}`}
          />
        </h2>
      )}
      {error && <p role="alert">{copy.failed}</p>}
      <button className={ui.button} onClick={() => window.print()}>
        {copy.print}
      </button>
    </article>
  );
}
