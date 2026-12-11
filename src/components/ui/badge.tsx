"use client";
import { useCompanyWords } from "@/components/localization/company-copy-provider";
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
export function Badge({ status, locale }: { status: QuoteListStatus; locale: Locale }) {
  const words = useCompanyWords();
  return (
    <span className={`${styles.badge} ${styles[variants[status]!]}`} data-status={status}>
      {words(quoteListCopy, locale)[status]}
    </span>
  );
}
