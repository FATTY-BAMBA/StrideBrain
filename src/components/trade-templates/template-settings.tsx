"use client";
import { FactsList } from "@/components/ui/facts-list";
import { SectionHeading } from "@/components/ui/section-heading";
import { FormGrid } from "@/components/ui/form-grid";
import ui from "@/components/ui/ui.module.css";
import { labelColon } from "@/modules/localization/punctuation";
import { useCompanyWords } from "@/components/localization/company-copy-provider";
import { useState, useTransition, useId } from "react";
import { saveTemplateAction } from "@/app/[locale]/settings/template/actions";
import { fieldLabel, type TradeTemplate } from "@/modules/trade-templates/domain/template";
import { templateCopy } from "@/modules/localization/trade-template";
import type { Locale } from "@/modules/localization/config";
import styles from "./template.module.css";
export function TemplateSettings({
  initial,
  locale,
  editable,
}: {
  initial: TradeTemplate;
  locale: Locale;
  editable: boolean;
}) {
  const words = useCompanyWords();
  const [template, setTemplate] = useState(initial),
    [result, setResult] = useState<"SAVED" | "INVALID" | "CONFLICT" | "UNAVAILABLE" | null>(null),
    [key, setKey] = useState<string | null>(null);
  const [pending, startTransition] = useTransition(),
    copy = words(templateCopy, locale),
    id = useId();
  const change = (index: number, patch: Partial<TradeTemplate["fields"][number]>) => {
    setKey(null);
    setResult(null);
    setTemplate((t) => ({
      ...t,
      fields: t.fields.map((f, i) => (i === index ? { ...f, ...patch } : f)),
    }));
  };
  const move = (index: number, delta: number) => {
    setKey(null);
    setResult(null);
    setTemplate((t) => {
      const fields = [...t.fields];
      [fields[index], fields[index + delta]] = [fields[index + delta]!, fields[index]!];
      return { ...t, fields };
    });
  };
  if (!editable)
    return (
      <div className={ui.formWidth}>
        <p>{copy.readonly}</p>
        <SectionHeading>{copy.fields}</SectionHeading>
        <FactsList
          rows={template.fields.map((field) => ({
            key: field.key,
            label: fieldLabel(field, locale),
            value: [
              field.labelZhTw,
              field.labelEn,
              field.required ? copy.required : "",
              field.hidden ? copy.hidden : "",
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
        />
        <SectionHeading>{copy.stages}</SectionHeading>
        <FactsList
          rows={template.stages.map((stage) => ({
            key: stage.key,
            label: fieldLabel(stage, locale),
            value: locale === "zh-TW" ? stage.labelEn : stage.labelZhTw,
          }))}
        />
      </div>
    );
  return (
    <form
      className={`${styles.form} ${ui.formWidth} ${ui.panel} ${ui.panelBody}`}
      onSubmit={(event) => {
        event.preventDefault();
        const token = key ?? crypto.randomUUID();
        setKey(token);
        startTransition(async () => {
          const outcome = await saveTemplateAction(locale, template, token).catch(() => ({
            kind: "UNAVAILABLE" as const,
          }));
          setResult(outcome.kind);
          if (outcome.kind === "SAVED") {
            setTemplate((t) => ({ ...t, revision: t.revision + 1 }));
            setKey(null);
          }
        });
      }}
    >
      {!editable && <p>{copy.readonly}</p>}
      {result && <p role={result === "SAVED" ? "status" : "alert"}>{copy[result]}</p>}
      <fieldset disabled={!editable || pending} className={styles.body}>
        <legend>{copy.fields}</legend>
        {template.fields.map((field, index) => (
          <fieldset key={field.key} className={styles.row}>
            <legend>{fieldLabel(field, locale)}</legend>
            <FormGrid>
              {(locale === "zh-TW"
                ? (["labelZhTw", "labelEn"] as const)
                : (["labelEn", "labelZhTw"] as const)
              ).map((language) => (
                <label key={language} htmlFor={`${id}-${field.key}-${language}`}>
                  {language === "labelEn" ? copy.english : copy.chinese}
                  <input
                    id={`${id}-${field.key}-${language}`}
                    value={field[language]}
                    maxLength={80}
                    required
                    onChange={(e) => change(index, { [language]: e.target.value })}
                  />
                </label>
              ))}
            </FormGrid>
            <label>
              <input
                type="checkbox"
                checked={field.required}
                disabled={field.locked || field.hidden}
                onChange={(e) => change(index, { required: e.target.checked })}
              />
              {copy.required}
            </label>
            <label>
              <input
                type="checkbox"
                checked={field.hidden}
                disabled={field.locked}
                onChange={(e) =>
                  change(index, {
                    hidden: e.target.checked,
                  })
                }
              />
              {copy.hidden}
            </label>
            {field.locked && (
              <small>
                <span aria-hidden="true">🔒</span> {copy.locked}
              </small>
            )}
            <div>
              <button
                className={`${ui.button} ${ui.secondary}`}
                type="button"
                disabled={index === 0}
                aria-label={`${copy.up}${labelColon(locale)}${fieldLabel(field, locale)}`}
                onClick={() => move(index, -1)}
              >
                {copy.up}
              </button>{" "}
              <button
                className={`${ui.button} ${ui.secondary}`}
                type="button"
                disabled={index === template.fields.length - 1}
                aria-label={`${copy.down}${labelColon(locale)}${fieldLabel(field, locale)}`}
                onClick={() => move(index, 1)}
              >
                {copy.down}
              </button>
            </div>
          </fieldset>
        ))}
        <h2>{copy.stages}</h2>
        {template.stages.map((stage, index) => (
          <fieldset key={stage.key} className={styles.row}>
            <legend>{fieldLabel(stage, locale)}</legend>
            <FormGrid>
              {(locale === "zh-TW"
                ? (["labelZhTw", "labelEn"] as const)
                : (["labelEn", "labelZhTw"] as const)
              ).map((language) => (
                <label key={language}>
                  {language === "labelEn" ? copy.english : copy.chinese}
                  <input
                    value={stage[language]}
                    maxLength={80}
                    required
                    onChange={(e) => {
                      setKey(null);
                      setResult(null);
                      setTemplate((t) => ({
                        ...t,
                        stages: t.stages.map((s, i) =>
                          i === index ? { ...s, [language]: e.target.value } : s,
                        ),
                      }));
                    }}
                  />
                </label>
              ))}
            </FormGrid>
          </fieldset>
        ))}
        {editable && (
          <button className={`${ui.button} ${ui.primary}`} type="submit">
            {pending ? copy.saving : copy.save}
          </button>
        )}
      </fieldset>
    </form>
  );
}
