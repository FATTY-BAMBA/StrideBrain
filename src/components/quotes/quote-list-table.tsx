import type { ReactNode } from "react";
import type { CompanyWords } from "@/modules/localization/company-copy";
import Link from "next/link";
import type { Route } from "next";
import type { Locale } from "@/modules/localization/config";
import type { QuoteListRow } from "@/repositories/ports/quote-list-repository";
import { quoteListCopy } from "@/modules/localization/quote-list";
import { formatMoney } from "@/modules/finance/format-money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, NameCell, NumericCell } from "@/components/ui/table";
import styles from "@/components/ui/ui.module.css";
export function QuoteListTable({
  words,
  rows,
  locale,
  emptyAction,
  emptyMessage,
  jobLabel,
}: {
  rows: readonly QuoteListRow[];
  words: CompanyWords;
  locale: Locale;
  emptyAction?: ReactNode;
  emptyMessage?: string;
  jobLabel?: string;
}) {
  const c = words(quoteListCopy, locale);
  if (!rows.length) return <EmptyState title={emptyMessage ?? c.empty} action={emptyAction} />;
  return (
    <Table
      caption={c.title}
      headings={[
        { label: c.number },
        { label: jobLabel ?? c.job },
        { label: c.client },
        { label: c.status },
        { label: c.total, numeric: true },
        { label: c.date },
      ]}
    >
      {rows.map((row) => (
        <tr key={row.quoteKey}>
          <td>{row.documentNumber ?? (row.status === "FINAL" ? "—" : c.noNumber)}</td>
          <NameCell>
            <Link href={`/${locale}/projects/${encodeURIComponent(row.projectKey)}/quote` as Route}>
              {row.projectName}
            </Link>
          </NameCell>
          <td>{row.clientName}</td>
          <td>
            <Badge words={words} status={row.status} locale={locale} />
            {row.revisionInDraft ? <small className={styles.marker}>{c.revision}</small> : null}
          </td>
          <NumericCell>
            {row.totalAmount === undefined ? c.hidden : formatMoney(row.totalAmount, row.currency)}
          </NumericCell>
          <td>{row.date}</td>
        </tr>
      ))}
    </Table>
  );
}
