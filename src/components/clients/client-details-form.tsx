"use client";
import { FormGrid } from "@/components/ui/form-grid";
import { optionalLabel } from "@/components/ui/field";
import { SectionHeading } from "@/components/ui/section-heading";
import { FactsList } from "@/components/ui/facts-list";
import { Panel } from "@/components/ui/panel";
import ui from "@/components/ui/ui.module.css";
import { labelColon } from "@/modules/localization/punctuation";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import { useState, useTransition } from "react";
import { updateClientAction } from "@/app/[locale]/clients/actions";
import { CLIENT_DETAIL_FIELDS, type ClientErrors } from "@/modules/clients/domain/client-input";
import type { ClientRecord } from "@/repositories/ports/client-repository";
import type { Locale } from "@/modules/localization/config";
import { clientRecordsCopy } from "@/modules/localization/client-records";
import { firmEntryLabel, type FirmListEntry } from "@/modules/firm-lists/domain/contracts";
export function ClientDetailsForm({
  client,
  canEdit,
  clientTypes,
  locale,
}: {
  client: ClientRecord;
  canEdit: boolean;
  clientTypes: readonly FirmListEntry[];
  locale: Locale;
}) {
  const words = useCompanyWords();
  const c = words(clientRecordsCopy, locale),
    [values, setValues] = useState(client),
    [errors, setErrors] = useState<ClientErrors>({}),
    [pending, start] = useTransition(),
    [message, setMessage] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID());
  const limits = {
    nameEn: 200,
    nameZhTw: 200,
    clientType: 128,
    contactPerson: 200,
    phone: 80,
    email: 254,
    address: 1000,
    taxId: 8,
    note: 4000,
  };
  const orderedFields = [...CLIENT_DETAIL_FIELDS].sort((a, b) => {
    const first = locale === "zh-TW" ? "nameZhTw" : "nameEn";
    return a === first ? -1 : b === first ? 1 : 0;
  });
  if (!canEdit)
    return (
      <section className={ui.formWidth}>
        <SectionHeading>{c.details}</SectionHeading>
        <p>{c.readonly}</p>
        <FactsList
          rows={[
            { key: "reference", label: c.reference, value: client.businessKey },
            ...orderedFields.map((field) => ({
              key: field,
              label: c[field],
              value:
                field === "clientType"
                  ? firmEntryLabel(clientTypes, client.clientType, locale)
                  : client[field] || "—",
            })),
          ]}
        />
      </section>
    );
  return (
    <section className={ui.formWidth}>
      <SectionHeading>{c.details}</SectionHeading>
      <Panel>
        <p>
          {c.reference}
          {labelColon(locale)}
          {client.businessKey}
        </p>
        {!canEdit && <p>{c.readonly}</p>}
        <form
          className={ui.formWidth}
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const input = {
                ...Object.fromEntries(CLIENT_DETAIL_FIELDS.map((field) => [field, values[field]])),
                businessKey: client.businessKey,
                expectedUpdatedAt: values.updatedAt,
                idempotencyKey: key,
              };
              const result = await updateClientAction(locale, input);
              setMessage(c[result.kind]);
              setErrors(result.kind === "INVALID" ? result.errors : {});
              if (result.kind === "SAVED") {
                setValues((v) => ({ ...v, updatedAt: result.updatedAt }));
                setKey(crypto.randomUUID());
              }
            });
          }}
          aria-busy={pending}
        >
          <FormGrid>
            {orderedFields.map((field) => {
              const optional = !["nameEn", "nameZhTw", "clientType"].includes(field);
              const common = {
                id: `client-${field}`,
                name: field,
                value: values[field],
                disabled: pending || !canEdit,
                "aria-invalid": !!errors[field],
                "aria-describedby": errors[field] ? `client-error-${field}` : undefined,
                onChange: (e: { target: { value: string } }) =>
                  setValues((v) => ({ ...v, [field]: e.target.value })),
              };
              return (
                <div key={field}>
                  <label htmlFor={common.id}>{optionalLabel(c[field], locale, optional)}</label>
                  {field === "clientType" ? (
                    <select {...common}>
                      {clientTypes
                        .filter((type) => type.active || type.key === client.clientType)
                        .map((type) => (
                          <option key={type.key} value={type.key}>
                            {firmEntryLabel(clientTypes, type.key, locale)}
                          </option>
                        ))}
                    </select>
                  ) : field === "address" || field === "note" ? (
                    <textarea {...common} maxLength={limits[field]} />
                  ) : (
                    <input
                      {...common}
                      required={!optional}
                      type={field === "email" ? "email" : "text"}
                      inputMode={field === "taxId" ? "numeric" : undefined}
                      maxLength={limits[field]}
                    />
                  )}
                  {errors[field] && (
                    <small id={`client-error-${field}`} role="alert">
                      {field === "taxId" ? c.taxError : c[errors[field]!]}
                    </small>
                  )}
                </div>
              );
            })}
          </FormGrid>
          {message && <p role="status">{message}</p>}
          {canEdit && (
            <button className={`${ui.button} ${ui.primary}`} disabled={pending}>
              {pending ? c.saving : c.save}
            </button>
          )}
        </form>
      </Panel>
    </section>
  );
}
