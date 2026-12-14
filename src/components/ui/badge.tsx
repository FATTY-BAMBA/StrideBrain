import type { CompanyWords } from "@/modules/localization/company-copy";
import type { QuoteListStatus } from "@/modules/quotes/domain/quote-list";
import type { Locale } from "@/modules/localization/config";
import { quoteListCopy } from "@/modules/localization/quote-list";
import styles from "./ui.module.css";
const variants: Record<QuoteListStatus, string> = {
  DRAFT: "draft",
  INTERNAL_REVIEW: "review",
  ISSUED: "issued",
  ACCEPTED: "accepted",
  FINAL: "final",
};
export type BadgeTone = "neutral" | "information" | "warning" | "positive" | "danger" | "final";
const tones: Record<BadgeTone, string> = {
  neutral: "draft",
  information: "review",
  warning: "issued",
  positive: "accepted",
  danger: "errorNotice",
  final: "final",
};
export function Badge(
  props:
    | { status: QuoteListStatus; locale: Locale; words: CompanyWords }
    | { tone: BadgeTone; label: string },
) {
  const variant = "tone" in props ? tones[props.tone] : variants[props.status];
  return (
    <span
      className={`${styles.badge} ${styles[variant]}`}
      data-status={"status" in props ? props.status : undefined}
    >
      {"label" in props ? props.label : props.words(quoteListCopy, props.locale)[props.status]}
    </span>
  );
}
