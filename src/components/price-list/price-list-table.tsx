import type { ReactNode } from "react";
import type { CompanyWords } from "@/modules/localization/company-copy";
import type { Locale } from "@/modules/localization/config";
import { priceListCopy } from "@/modules/localization/price-list";
import type { PriceListRow } from "@/repositories/ports/price-list-repository";
import { Table, NameCell, NumericCell } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { PriceSource } from "./price-source";
import { PriceHistory } from "./price-history";
export function PriceListTable({
  words,
  rows,
  locale,
  emptyAction,
  emptyMessage,
}: {
  rows: readonly PriceListRow[];
  words: CompanyWords;
  locale: Locale;
  emptyAction?: ReactNode;
  emptyMessage?: string;
}) {
  const c = words(priceListCopy, locale);
  if (!rows.length) return <EmptyState title={emptyMessage ?? c.empty} action={emptyAction} />;
  return (
    <Table
      stacked
      caption={c.title}
      headings={[
        { label: c.item },
        { label: c.unit },
        { label: c.lastPrice, numeric: true },
        { label: c.timesQuoted, numeric: true },
        { label: c.lastQuoted },
        { label: c.history },
      ]}
    >
      {rows.map((row) => (
        <tr key={`${row.description}-${row.unit}`}>
          <NameCell>{row.description}</NameCell>
          <td>{row.unit}</td>
          <NumericCell>
            <PriceSource words={words} price={row} locale={locale} />
          </NumericCell>
          <NumericCell>{row.timesQuoted}</NumericCell>
          <td>{row.issuedOn}</td>
          <td>
            <PriceHistory
              description={row.description}
              unit={row.unit}
              locale={locale}
              label={`${row.description} · ${row.unit}`}
            />
          </td>
        </tr>
      ))}
    </Table>
  );
}
