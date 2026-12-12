import { createElement } from "react";
import { labelColon } from "@/modules/localization/punctuation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { companyWords } from "@/modules/localization/company-copy";
import {
  CompanyCopyProvider,
  useCompanyWords,
} from "@/components/localization/company-copy-provider";
import {
  printTemplate,
  interiorTemplate,
  templateWording,
} from "@/modules/trade-templates/domain/template";
import { peopleCopy, roleDescription, roleLabel } from "@/modules/localization/people";
import { quoteListCopy } from "@/modules/localization/quote-list";
import { clientRecordsCopy } from "@/modules/localization/client-records";
import { previewSessionCopy } from "@/modules/preview-session/copy";
import { companyWordDefects } from "../design/route-sweep";

describe("company copy boundary", () => {
  it.each(["en", "zh-TW"] as const)(
    "localizes every dictionary and protects roles/placeholders in %s",
    (locale) => {
      const words = companyWords({ tradeTemplate: printTemplate });
      for (const copy of [
        words(peopleCopy, locale),
        words(quoteListCopy, locale),
        words(clientRecordsCopy, locale),
      ])
        expect(
          Object.values(copy)
            .join(" ")
            .replace(/專案經理|project manager/gi, ""),
        ).not.toMatch(locale === "en" ? /\b(?:jobs?|projects?)\b/i : /專案/);
      expect(words(roleLabel, locale, "PROJECT_MANAGER_ESTIMATOR")).toBe(
        roleLabel(locale, "PROJECT_MANAGER_ESTIMATOR"),
      );
      expect(words(roleDescription, locale, "PROJECT_MANAGER_ESTIMATOR")).toContain(
        locale === "en" ? "orders" : "訂單",
      );
      const raw = locale === "en" ? "Synthetic demo data for {job}" : "{job} 的合成示範資料";
      const name = "Project Job 專案 {order}";
      expect(
        templateWording(raw, locale, { tradeTemplate: printTemplate }).replace("{job}", () => name),
      ).toContain(name);
      expect(
        templateWording("{job} {project} {jobs}", locale, { tradeTemplate: printTemplate }),
      ).toBe("{job} {project} {jobs}");
      expect(companyWords({ tradeTemplate: interiorTemplate })(peopleCopy, locale)).toEqual(
        peopleCopy(locale),
      );
    },
  );
  it("keeps company renders independent and does not rewrite record names", () => {
    function Screen() {
      const words = useCompanyWords();
      return createElement("p", null, words(quoteListCopy, "en").job, " — My Project Job");
    }
    const render = (template: typeof printTemplate) =>
      renderToStaticMarkup(
        createElement(
          CompanyCopyProvider,
          { company: { tradeTemplate: template } },
          createElement(Screen),
        ),
      );
    expect(render(printTemplate)).toContain("Order — My Project Job");
    expect(render(interiorTemplate)).toContain("Job — My Project Job");
    expect(render(printTemplate)).toContain("Order — My Project Job");
  });
  it.each(["en", "zh-TW"] as const)("keeps all six static picker roles aligned in %s", (locale) => {
    const copy = previewSessionCopy(locale);
    const roles = {
      owner: "ORGANIZATION_ADMIN",
      printOwner: "ORGANIZATION_ADMIN",
      projectManager: "PROJECT_MANAGER_ESTIMATOR",
      printStaff: "PROJECT_MANAGER_ESTIMATOR",
      finance: "FINANCIAL_REVIEWER",
      viewer: "VIEWER",
    } as const;
    for (const [key, role] of Object.entries(roles))
      expect(copy[key as keyof typeof roles].split(" — ")[1]).toBe(roleLabel(locale, role));
  });
  it("the HTTP guard exempts roles and exact stored names only", () => {
    expect(companyWordDefects("<p>Project manager My Project</p>", "en", ["My Project"])).toEqual(
      [],
    );
    expect(companyWordDefects("<p>Project manager: open jobs</p>", "en")).toHaveLength(1);
    expect(companyWordDefects("<p>專案經理：建立專案</p>", "zh-TW")).toHaveLength(1);
  });
});

it("uses full-width label punctuation only in zh-TW", () => {
  expect(labelColon("zh-TW")).toBe("：");
  expect(labelColon("en")).toBe(": ");
});
