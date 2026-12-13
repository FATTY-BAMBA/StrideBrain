import { quoteIssueCopy } from "@/modules/localization/quote-issue";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FirmDetailsForm } from "@/components/quote-issue/firm-details-form";
import { emptyFirmDetails } from "@/modules/quote-issue/domain/contracts";
vi.mock("@/app/[locale]/projects/[projectKey]/quote/issue-actions", () => ({
  quoteIssueMutationAction: vi.fn(),
}));
it.each([
  {
    locale: "en" as const,
    labels: [
      "Email (optional)",
      "Default terms (English) (optional)",
      "Default terms (Traditional Chinese) (optional)",
    ],
  },
  {
    locale: "zh-TW" as const,
    labels: ["電子郵件（選填）", "預設條款（英文）（選填）", "預設條款（繁體中文）（選填）"],
  },
])(
  "labels optional Settings fields in $locale without requiring completion to save",
  ({ locale, labels }) => {
    const html = renderToStaticMarkup(
      createElement(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: true }),
    );
    for (const label of labels) expect(html).toContain(label);
    expect(html).not.toMatch(/required[ =]/);
    expect(html).not.toContain("disabled");
  },
);

it.each(["en", "zh-TW"] as const)(
  "puts the current-language legal name first and retains every Settings field (%s)",
  (locale) => {
    const html = renderToStaticMarkup(
      createElement(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: true }),
    );
    const copy = quoteIssueCopy(locale);
    const labels = [...html.matchAll(/<label>([^<]+)/g)].map((match) => match[1]);
    expect(labels[0]).toBe(locale === "zh-TW" ? copy.legalNameZhTw : copy.legalNameEn);
    expect(labels).toHaveLength(10);
    for (const label of [
      copy.legalNameZhTw,
      copy.legalNameEn,
      copy.taxId,
      copy.addressZhTw,
      copy.addressEn,
      copy.phone,
      copy.defaultValidityDays,
    ])
      expect(labels).toContain(label);
  },
);
