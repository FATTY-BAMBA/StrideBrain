import { companyWords } from "@/modules/localization/company-copy";
import type { TradeTemplate } from "@/modules/trade-templates/domain/template";
import type { Locale } from "@/modules/localization/config";
import type { HomeDecision } from "@/modules/home-desk/application/decision-sources";
import { decisionPresentation } from "@/modules/home-desk/presentation";
import { projectListCopy } from "@/modules/localization/project-list";
export function projectNextStep(
  item: HomeDecision | null | undefined,
  locale: Locale,
  catalog?: { tradeTemplate?: TradeTemplate },
) {
  if (!item) return null;
  const shared = decisionPresentation(item, locale, [], catalog);
  const copy = companyWords(catalog)(projectListCopy, locale);
  return {
    ...shared,
    sentence: item.kind === "ISSUE_QUOTE" ? copy.saved : shared.sentence,
    label:
      item.kind === "ISSUE_QUOTE" || (item.kind === "AWAITING_CLIENT" && !item.canAccept)
        ? copy.openQuote
        : shared.label,
  };
}
