"use client";
import { FormGrid } from "@/components/ui/form-grid";
import { Panel } from "@/components/ui/panel";
import ui from "@/components/ui/ui.module.css";
import { useCompanyWords } from "@/components/localization/company-copy-provider";
import { useState, useTransition } from "react";
import type { Locale } from "@/modules/localization/config";
import {
  fieldLabel,
  visibleFields,
  type TradeTemplate,
} from "@/modules/trade-templates/domain/template";
import { saveProjectFields } from "@/app/[locale]/projects/[projectKey]/template-actions";
import { templateCopy } from "@/modules/localization/trade-template";
import styles from "./template.module.css";
export function ProjectFields({
  locale,
  projectKey,
  template,
  values,
}: {
  locale: Locale;
  projectKey: string;
  template: TradeTemplate;
  values: Readonly<Record<string, string>>;
}) {
  const words = useCompanyWords();
  const [pending, start] = useTransition(),
    [result, setResult] = useState<"SAVED" | "INVALID" | "CONFLICT" | "UNAVAILABLE" | null>(null),
    [key, setKey] = useState<string | null>(null),
    copy = words(templateCopy, locale);
  return (
    <details>
      <summary className={`${ui.button} ${ui.secondary}`}>
        {locale === "zh-TW"
          ? `編輯${template.jobNameZhTw}資料`
          : `Edit ${template.jobNameEn.toLowerCase()} details`}
      </summary>
      <Panel className={`${ui.formWidth} ${styles.editPanel}`}>
        <form
          className={styles.form}
          onChange={() => setKey(null)}
          action={(data) => {
            const token = key ?? crypto.randomUUID();
            setKey(token);
            const input = Object.fromEntries(
              visibleFields(template)
                .filter((f) => !f.binding)
                .map((f) => [f.key, data.get(f.key)]),
            );
            start(async () => {
              const r = await saveProjectFields(
                locale,
                projectKey,
                input,
                template.revision,
                token,
              ).catch(() => ({ kind: "UNAVAILABLE" as const }));
              setResult(r.kind);
              if (r.kind === "SAVED") setKey(null);
            });
          }}
        >
          {result && <p role={result === "SAVED" ? "status" : "alert"}>{copy[result]}</p>}
          <fieldset disabled={pending} className={styles.body}>
            <FormGrid>
              {visibleFields(template)
                .filter((f) => !f.binding)
                .map((f) => (
                  <label key={f.key}>
                    {fieldLabel(f, locale)}
                    {f.type === "choice" ? (
                      <select name={f.key} defaultValue={values[f.key] ?? ""} required={f.required}>
                        <option value="" />
                        {f.choices?.map((c) => (
                          <option key={c.key} value={c.key}>
                            {fieldLabel(c, locale)}
                          </option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea
                        name={f.key}
                        defaultValue={values[f.key] ?? ""}
                        maxLength={4000}
                        required={f.required}
                      />
                    ) : (
                      <input
                        name={f.key}
                        defaultValue={values[f.key] ?? ""}
                        type={f.type === "date" ? "date" : "text"}
                        maxLength={f.key === "item" ? 200 : 500}
                        required={f.required}
                      />
                    )}
                  </label>
                ))}
            </FormGrid>
            <button className={`${ui.button} ${ui.secondary}`} type="submit">
              {pending ? copy.saving : locale === "zh-TW" ? "儲存欄位" : "Save fields"}
            </button>
          </fieldset>
        </form>
      </Panel>
    </details>
  );
}
