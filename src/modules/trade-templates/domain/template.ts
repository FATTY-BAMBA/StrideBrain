import starters from "./starters.json";
import type { Locale } from "@/modules/localization/config";
export type TemplateField = Readonly<{
  key: string;
  labelEn: string;
  labelZhTw: string;
  type: "text" | "textarea" | "integer" | "decimal" | "date" | "choice" | "multi-choice";
  required: boolean;
  hidden: boolean;
  order: number;
  locked: boolean;
  assistant: boolean;
  binding?: string;
  choices?: readonly Readonly<{ key: string; labelEn: string; labelZhTw: string }>[];
}>;
export type TradeTemplate = Readonly<{
  key: string;
  artworkApproval?: {
    readyEn: string;
    readyZhTw: string;
    approvedEn: string;
    approvedZhTw: string;
    blockedEn: string;
    blockedZhTw: string;
    actionEn: string;
    actionZhTw: string;
  };
  revision: number;
  jobNameEn: string;
  jobNameZhTw: string;
  usesArea: boolean;
  comparisonType: string | null;
  initialStage: "DISCOVERY" | "QUOTE_REVIEW";
  defaultSubtype: string | null;
  fields: readonly TemplateField[];
  stages: readonly Readonly<{ key: string; labelEn: string; labelZhTw: string }>[];
}>;
export const interiorTemplate = starters[0] as TradeTemplate;
export const printTemplate = starters[1] as TradeTemplate;
export const industrialPrintTemplate = starters[2] as TradeTemplate;
export const templateCatalogue: readonly TradeTemplate[] = starters as TradeTemplate[];
export function tradeTemplate(catalog?: { tradeTemplate?: TradeTemplate } | null): TradeTemplate {
  return catalog?.tradeTemplate ?? interiorTemplate;
}
export function fieldLabel(field: { labelEn: string; labelZhTw: string }, locale: Locale) {
  return locale === "zh-TW" ? field.labelZhTw : field.labelEn;
}
export function visibleFields(template: TradeTemplate) {
  return template.fields.filter((f) => !f.hidden).toSorted((a, b) => a.order - b.order);
}
export function isOrderStatus(key: string) {
  return key === "paymentStatus" || key === "invoiceStatus";
}
export function finishedTemplate(
  current: TradeTemplate,
  snapshot: unknown,
  status: string,
  stage: string,
): TradeTemplate {
  if (
    !(stage === "COMPLETE" || ["COMPLETED", "CLOSED", "ARCHIVED"].includes(status)) ||
    !isTemplate(snapshot)
  )
    return current;
  // Orders delivered before SB-123 can still be paid. Never apply live Settings to them.
  if (
    !["industrial-print", "print-shop"].includes(snapshot.key) ||
    snapshot.fields.some((f) => isOrderStatus(f.key))
  )
    return snapshot;
  const fields = snapshot.fields.toSorted((a, b) => a.order - b.order);
  const delivery = fields.findIndex((f) => f.key === "deliveryMethod");
  const starter = templateCatalogue.find((t) => t.key === snapshot.key)!;
  fields.splice(delivery + 1, 0, ...starter.fields.filter((f) => isOrderStatus(f.key)));
  return { ...snapshot, fields: fields.map((field, order) => ({ ...field, order })) };
}
export function isTemplate(value: unknown): value is TradeTemplate {
  if (!value || typeof value !== "object") return false;
  const t = value as TradeTemplate;
  return (
    typeof t.key === "string" &&
    Number.isInteger(t.revision) &&
    Array.isArray(t.fields) &&
    Array.isArray(t.stages) &&
    typeof t.usesArea === "boolean"
  );
}
const label = (v: unknown): v is string =>
  typeof v === "string" && !!v.trim() && v.length <= 80 && !/[\u0000-\u001f\u007f]/.test(v);
/** Settings may change presentation only, never keys, types, choices or authority. */
export function editTemplate(current: TradeTemplate, raw: unknown): TradeTemplate | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as { revision?: unknown; fields?: unknown; stages?: unknown };
  if (
    input.revision !== current.revision ||
    !Array.isArray(input.fields) ||
    !Array.isArray(input.stages) ||
    input.fields.length !== current.fields.length ||
    input.stages.length !== current.stages.length
  )
    return null;
  const seen = new Set<string>();
  const fields: TemplateField[] = [];
  for (const [order, value] of input.fields.entries()) {
    if (!value || typeof value !== "object") return null;
    const old = current.fields.find((f) => f.key === value.key);
    if (
      !old ||
      seen.has(old.key) ||
      !label(value.labelEn) ||
      !label(value.labelZhTw) ||
      typeof value.hidden !== "boolean" ||
      typeof value.required !== "boolean" ||
      (old.locked && (value.hidden || !value.required))
    )
      return null;
    seen.add(old.key);
    fields.push({
      ...old,
      labelEn: value.labelEn.trim(),
      labelZhTw: value.labelZhTw.trim(),
      hidden: value.hidden,
      required: value.required,
      order,
    });
  }
  const rawStages = input.stages;
  const stages = current.stages.map((old) => {
    const matches = rawStages.filter((s: { key?: unknown }) => s?.key === old.key);
    const stage = matches[0];
    return matches.length === 1 && label(stage?.labelEn) && label(stage?.labelZhTw)
      ? { ...old, labelEn: stage.labelEn.trim(), labelZhTw: stage.labelZhTw.trim() }
      : null;
  });
  if (stages.some((s) => !s)) return null;
  return {
    ...current,
    revision: current.revision + 1,
    fields,
    stages: stages as TradeTemplate["stages"],
  };
}
export function validateTemplateValues(
  template: TradeTemplate,
  raw: unknown,
  previous: Readonly<Record<string, string>> = {},
): { values: Record<string, string>; errors: Record<string, "required" | "invalid" | "tooLong"> } {
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const values = { ...previous },
    errors: Record<string, "required" | "invalid" | "tooLong"> = {};
  for (const field of template.fields.filter((f) => !f.binding)) {
    if (field.hidden) continue;
    const v = input[field.key];
    if (typeof v !== "string") {
      if (field.required || v != null) errors[field.key] = "required";
      else values[field.key] = "";
      continue;
    }
    const text = v.trim();
    values[field.key] = text;
    if (!text) {
      if (field.required) errors[field.key] = "required";
      continue;
    }
    if (text.length > (field.type === "textarea" ? 4000 : field.key === "item" ? 200 : 500))
      errors[field.key] = "tooLong";
    else if (
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) ||
      (field.type !== "textarea" && /[\r\n]/.test(text))
    )
      errors[field.key] = "invalid";
    else if (field.type === "integer" && !/^[1-9]\d{0,8}$/.test(text))
      errors[field.key] = "invalid";
    else if (
      field.type === "date" &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(text) ||
        !Number.isFinite(Date.parse(text)) ||
        new Date(text).toISOString().slice(0, 10) !== text)
    )
      errors[field.key] = "invalid";
    else if (field.type === "choice" && !field.choices?.some((c) => c.key === text))
      errors[field.key] = "invalid";
  }
  return { values, errors };
}
export function visibleTemplateValues(
  template: TradeTemplate,
  values: unknown,
  locale: Locale,
  surface: "order" | "summary" = "summary",
) {
  const record = values && typeof values === "object" ? (values as Record<string, unknown>) : {};
  return visibleFields(template)
    .filter(
      (f) =>
        !f.binding &&
        (isOrderStatus(f.key)
          ? surface === "order"
          : typeof record[f.key] === "string" && record[f.key]),
    )
    .map((f) => ({
      key: f.key,
      label: fieldLabel(f, locale),
      value: f.choices?.find((c) => c.key === record[f.key])
        ? fieldLabel(
            f.choices.find((c) => c.key === record[f.key])!,
            locale,
          )
        : (record[f.key] as string) || "—",
    }));
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
export function templateCatalog(value: unknown): { tradeTemplate?: TradeTemplate } {
  if (value === undefined) return {};
  if (!isTemplate(value)) throw Error("TEMPLATE_UNAVAILABLE");
  return canonical(value) === canonical(interiorTemplate) ? {} : { tradeTemplate: value };
}

/** Apply template nouns to interface copy, never to a person's stored text. */
export function templateWording(
  text: string,
  locale: Locale,
  catalog?: { tradeTemplate?: TradeTemplate } | null,
): string {
  const t = tradeTemplate(catalog);
  if (t.jobNameEn === interiorTemplate.jobNameEn && t.jobNameZhTw === interiorTemplate.jobNameZhTw)
    return text;
  // Tokens and official role names are identities, not replaceable job nouns.
  return text
    .split(/(\{[^{}]*\}|專案經理|\bproject managers?\b)/gi)
    .map((part, index) => {
      if (index % 2) return part;
      if (locale === "zh-TW") return part.replaceAll("專案", t.jobNameZhTw);
      return part.replace(
        /\b(?:(a)(\s+))?(jobs?|projects?)\b/gi,
        (_match, article: string | undefined, space: string | undefined, word: string) => {
          const plural = /s$/i.test(word);
          const noun = t.jobNameEn + (plural ? "s" : "");
          const replacement = /^[A-Z]/.test(word) ? noun : noun.toLowerCase();
          if (!article) return replacement;
          const adjusted = /^[aeiou]/i.test(noun) ? article + "n" : article;
          return adjusted + space + replacement;
        },
      );
    })
    .join("");
}

export function templateCopy<T extends Record<string, string>>(
  copy: T,
  locale: Locale,
  catalog?: { tradeTemplate?: TradeTemplate } | null,
): T {
  if (!catalog?.tradeTemplate) return copy;
  return Object.fromEntries(
    Object.entries(copy).map(([k, v]) => [k, templateWording(v, locale, catalog)]),
  ) as T;
}

/** Old finished snapshots are immutable; fall back to the starter's disclosure policy. */
export function assistantFields(template: TradeTemplate) {
  const starter = starters.find((t) => t.key === template.key);
  return visibleFields(template).filter(
    (field) =>
      (field.assistant ?? starter?.fields.find((f) => f.key === field.key)?.assistant ?? true) &&
      starter?.fields.find((f) => f.key === field.key)?.assistant !== false,
  );
}

export function artworkApproval(template: TradeTemplate) {
  return (
    template.artworkApproval ??
    (starters.find((t) => t.key === template.key) as TradeTemplate | undefined)?.artworkApproval
  );
}
