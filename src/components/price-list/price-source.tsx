import ui from "@/components/ui/ui.module.css";
import type { CompanyWords } from "@/modules/localization/company-copy";
import type { QuotedItemPrice } from "@/repositories/ports/price-list-repository";
import { formatMoney } from "@/modules/finance/format-money";
import { priceListCopy } from "@/modules/localization/price-list";
import type { Locale } from "@/modules/localization/config";
export function PriceSource({
  words,
  price,
  locale,
}: {
  price: QuotedItemPrice;
  locale: Locale;
  words: CompanyWords;
}) {
  const amount = formatMoney(price.unitPrice, price.currency);
  return (
    <a
      className={ui.recordLink}
      href={`/api/quotes/${encodeURIComponent(price.versionId)}/pdf`}
      target="_blank"
      rel="noreferrer"
      aria-label={`${amount} · ${words(priceListCopy, locale).source} ${price.documentNumber}`}
    >
      {amount} · {price.documentNumber}
    </a>
  );
}
