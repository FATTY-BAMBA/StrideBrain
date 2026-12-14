"use client";
import { FormGrid } from "@/components/ui/form-grid";
import { optionalLabel } from "@/components/ui/field";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { FactsList } from "@/components/ui/facts-list";
import { SectionHeading } from "@/components/ui/section-heading";
import { useState, useTransition } from "react";
import { quoteIssueMutationAction } from "@/app/[locale]/projects/[projectKey]/quote/issue-actions";
import type { FirmDetails } from "@/modules/quote-issue/domain/contracts";
import type { Locale } from "@/modules/localization/config";
import { quoteIssueCopy } from "@/modules/localization/quote-issue";
import ui from "@/components/ui/ui.module.css";
import styles from "./quote-issue.module.css";
export function FirmDetailsForm({
  locale,
  details,
  canManage,
}: {
  locale: Locale;
  details: FirmDetails;
  canManage: boolean;
}) {
  const words = useCompanyWords();
  const copy = words(quoteIssueCopy, locale),
    [values, setValues] = useState(details),
    [pending, start] = useTransition();
  const [message, setMessage] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID());
  const pair = <T extends "legalName" | "address" | "terms">(prefix: T) =>
    locale === "zh-TW"
      ? ([`${prefix}ZhTw`, `${prefix}En`] as const)
      : ([`${prefix}En`, `${prefix}ZhTw`] as const);
  const orderedFields = [
    ...pair("legalName"),
    "taxId",
    ...pair("address"),
    "phone",
    "email",
    "defaultValidityDays",
    ...pair("terms"),
  ] as const;
  const baseLabel = (field: (typeof orderedFields)[number]) =>
    copy[field]
      .replace(/ \(optional\)|（選填）/g, "")
      .replace(", optional)", ")")
      .replace("，選填）", "）");
  const fieldLabel = (field: (typeof orderedFields)[number]) =>
    optionalLabel(baseLabel(field), locale, field === "email" || field.startsWith("terms"));
  if (!canManage)
    return (
      <section className={styles.section}>
        <SectionHeading>{copy.firm}</SectionHeading>
        <p>{copy.readonly}</p>
        <div className={ui.formWidth}>
          <FactsList
            rows={orderedFields.map((field) => ({
              key: field,
              label: baseLabel(field),
              value: details[field] || "—",
            }))}
          />
        </div>
      </section>
    );
  return (
    <section className={styles.section} aria-busy={pending}>
      <SectionHeading>{copy.firm}</SectionHeading>
      {!canManage && <p>{copy.readonly}</p>}
      <form
        className={`${ui.formWidth} ${ui.panel} ${ui.panelBody}`}
        onSubmit={(event) => {
          event.preventDefault();
          start(async () => {
            const result = await quoteIssueMutationAction(locale, "saveFirm", {
              details: values,
              idempotencyKey: key,
            });
            setMessage(copy[result.kind]);
            if (result.kind === "SETTINGS_SAVED") setKey(crypto.randomUUID());
          });
        }}
      >
        <FormGrid>
          {orderedFields.map((field) => (
            <label key={field}>
              {fieldLabel(field)}
              {field.startsWith("terms") || field.startsWith("address") ? (
                <textarea
                  value={values[field]}
                  disabled={!canManage || pending}
                  maxLength={field.startsWith("terms") ? 10000 : 500}
                  onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                />
              ) : (
                <input
                  value={values[field]}
                  disabled={!canManage || pending}
                  type={
                    field === "defaultValidityDays"
                      ? "number"
                      : field === "email"
                        ? "email"
                        : "text"
                  }
                  min={1}
                  max={365}
                  maxLength={
                    field === "taxId" ? 8 : field === "phone" ? 80 : field === "email" ? 254 : 200
                  }
                  inputMode={field === "taxId" ? "numeric" : undefined}
                  onChange={(event) =>
                    setValues({
                      ...values,
                      [field]:
                        field === "defaultValidityDays"
                          ? Number(event.target.value)
                          : event.target.value,
                    })
                  }
                />
              )}
            </label>
          ))}
        </FormGrid>
        {message && (
          <p role="status" className={styles.notice}>
            {message}
          </p>
        )}
        {canManage && (
          <button className={`${ui.button} ${ui.secondary}`} disabled={pending}>
            {pending ? copy.pending : copy.saveFirm}
          </button>
        )}
      </form>
    </section>
  );
}
