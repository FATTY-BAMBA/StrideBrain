import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { companyWords } from "@/modules/localization/company-copy";
import { printTemplate, templateWording } from "@/modules/trade-templates/domain/template";
import { homeDeskCopy } from "@/modules/localization/home-desk";
import { jobDraftCopy, jobDraftMessage } from "@/modules/localization/job-draft";
import { jobsCopy } from "@/modules/localization/jobs";
import { projectListCopy } from "@/modules/localization/project-list";
import { seededFirmLists } from "@/fixtures/firm-lists";
import { companyWordDefects } from "../design/route-sweep";

const print = { tradeTemplate: printTemplate };
describe("SB-112 review round one", () => {
  it.each([
    "home-desk/home-desk",
    "projects/project-workspace-overview",
    "quotes/quote-list-table",
    "quotes/quote-list-nav",
    "price-list/price-list-table",
    "price-list/price-source",
    "comparisons/comparison-start",
    "comparisons/comparison-state",
    "demo-value/preview-entry",
    "ui/badge",
  ])("keeps %s server-renderable without a client directive", (file) => {
    const source = readFileSync(`src/components/${file}.tsx`, "utf8");
    expect(source).not.toMatch(/^\s*["']use client["']/);
    expect(source).not.toContain("useCompanyWords");
    expect(source).toContain("words: CompanyWords");
  });
  it.each([
    ["Create a job", "Create an order"],
    ["Choose a project", "Choose an order"],
    ["To close a job, open it…", "To close an order, open it…"],
    ["Open a project workspace…", "Open an order workspace…"],
    ["…from a job’s Quote tab.", "…from an order’s Quote tab."],
    ["A job", "An order"],
  ])("adjusts the article in %s", (source, expected) => {
    expect(templateWording(source, "en", print)).toBe(expected);
  });
  it("protects plural roles and exempts them from the HTTP wording guard", () => {
    expect(templateWording("Project managers can open jobs.", "en", print)).toBe(
      "Project managers can open orders.",
    );
    expect(companyWordDefects("<p>Project managers can open orders.</p>", "en")).toEqual([]);
    expect(companyWordDefects("<p>Project managers can open jobs.</p>", "en")).toHaveLength(1);
  });
  it.each(["en", "zh-TW"] as const)("applies company wording exactly once in %s", (locale) => {
    const catalog = {
      ...seededFirmLists,
      tradeTemplate: { ...printTemplate, jobNameEn: "Print job", jobNameZhTw: "印刷專案" },
    };
    const words = companyWords(catalog);
    const expected = locale === "en" ? "New print job" : "新增印刷專案";
    expect(words(homeDeskCopy, locale).newJob).toBe(expected);
    expect(words(projectListCopy, locale).newJob).toBe(expected);
    expect(words(jobsCopy, locale, catalog).newJob).toBe(expected);
    expect(words(jobDraftCopy, locale).create).toBe(
      locale === "en" ? "Create a print job" : "建立印刷專案",
    );
    expect(
      jobDraftMessage(
        locale,
        {
          kind: "EMPTY",
          draft: {
            values: {},
            scopeCategoryIds: [],
            kept: [],
            dropped: [],
            clientMode: "new",
            clientBusinessKey: "",
          },
        },
        catalog,
      ),
    ).not.toMatch(/print print|印刷印刷/);
  });
});
