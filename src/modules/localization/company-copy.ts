import type { Locale } from "./config";
import { templateWording, type TradeTemplate } from "@/modules/trade-templates/domain/template";
export type CopyCompany = { tradeTemplate?: TradeTemplate } | null | undefined;
/** Only static UI dictionaries pass through here. Interpolate record text afterwards. */
export function companyWords(company: CopyCompany) {
  function translate<T>(value: T, locale: Locale): T {
    if (typeof value === "string") return templateWording(value, locale, company) as T;
    if (Array.isArray(value)) return value.map((entry) => translate(entry, locale)) as T;
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, translate(entry, locale)]),
      ) as T;
    return value;
  }
  return function words<A extends unknown[], R>(
    accessor: (locale: Locale, ...args: A) => R,
    locale: Locale,
    ...args: A
  ): R {
    return translate(accessor(locale, ...args), locale);
  };
}

export type CompanyWords = ReturnType<typeof companyWords>;
