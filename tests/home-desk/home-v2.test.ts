import { companyWords } from "@/modules/localization/company-copy";
// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { seededFirmLists } from "@/fixtures/firm-lists";
import { homeV2Copy, homeContext } from "@/modules/localization/home-v2";
import { homeExamples } from "@/modules/home-desk/application/home-examples";
import { GetHomeDesk, type HomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { ClosedJobEconomicsService } from "@/modules/economics/domain/closed-job-economics-service";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import { jobContext } from "../projects/job-fixture";
import { DecisionList, HomeDeskScreen } from "@/components/home-desk/home-desk";
import { HomeChat } from "@/components/assistant/home-chat";
import type { HomeChatState } from "@/modules/home-intelligence/chat-contracts";
const calls = vi.hoisted(() => ({
  ask: vi.fn(async (_state: HomeChatState, data: FormData) => ({
    turns: [
      { id: "u-1", role: "user" as const, text: String(data.get("message")) },
      { id: "a-2", role: "assistant" as const, text: "Saved answer" },
    ],
    context: {},
  })),
  draft: vi.fn(),
}));
vi.mock("@/app/[locale]/home-chat-actions", () => ({ askHomeAction: calls.ask }));
vi.mock("@/app/[locale]/job-draft-actions", () => ({
  draftJobFromHome: calls.draft,
  draftJobFromNewPage: vi.fn(),
}));
const project = {
  businessKey: "JOB-A",
  name: "Job A",
  active: true,
  stage: "QUOTE_REVIEW" as const,
};
const claim = {
  claimKey: "a",
  titleEn: "Signage",
  titleZhTw: "標示",
  warningCodes: [],
  kind: "CATEGORY_QUOTED_VARIANCE" as const,
  categoryId: "SIGNAGE",
  value: { direction: "ABOVE", variancePercent: "15.0" },
  evidenceReferenceIds: [],
};
function desk(): HomeDesk {
  return {
    kind: "AVAILABLE",
    catalog: seededFirmLists,
    today: "2026-12-01",
    assistantEnabled: true,
    canReadQuote: true,
    examples: [],
    projects: [project],
    canCreate: true,
    stageCounts: [],
    decisions: [
      { key: "r", kind: "REVIEW_QUOTE", project, claim },
      { key: "w", kind: "AWAITING_CLIENT", project: { ...project, businessKey: "JOB-B" } },
    ],
    findingsNotices: [],
    decisionsUnavailable: false,
    closedJobsUnavailable: false,
    closedJobs: [
      { project, lesson: {} as never, costDifference: null, financialState: "AVAILABLE" },
    ],
  };
}
for (const locale of ["en", "zh-TW"] as const) {
  it(`${locale}: firm date, zero/one/many context`, () => {
    expect(homeContext("2026-12-01", 0, locale)).toBe(
      locale === "en" ? "Tuesday 1 December" : "12 月 1 日 週二",
    );
    expect(homeContext("2026-12-01", 1, locale)).toContain(
      locale === "en" ? "1 thing needs" : "1 件事",
    );
    expect(homeContext("2026-12-01", 6, locale)).toContain(
      locale === "en" ? "6 things need" : "6 件事",
    );
  });
  for (const role of [
    "ORGANIZATION_ADMIN",
    "PROJECT_MANAGER_ESTIMATOR",
    "FINANCIAL_REVIEWER",
    "VIEWER",
  ] as const) {
    it(`${locale} ${role}: ordered authorized examples with exclusions and absent rows`, () => {
      const context = jobContext({ locale, role, capabilities: roleBundle(role) });
      const d = desk();
      const all = homeExamples(d, context, new Set());
      const copy = homeV2Copy(locale);
      expect(all).toEqual(
        role === "VIEWER"
          ? []
          : [
              copy.awaiting,
              copy.finding.replace("{job}", "Job A"),
              ...(context.capabilities.has("commercial:actual-read")
                ? [copy.lessons]
                : [copy.stage.replace("{stage}", locale === "en" ? "Quote" : "報價")]),
            ],
      );
      const excluded = homeExamples(d, context, new Set(["JOB-A"]));
      expect(excluded.join()).not.toContain("Job A");
      expect(excluded.some((text) => /actual costs|實際成本/.test(text))).toBe(
        context.capabilities.has("commercial:actual-read"),
      );
      expect(homeExamples({ ...d, decisions: [], closedJobs: [] }, context, new Set())).toEqual(
        role === "VIEWER"
          ? []
          : [copy.stage.replace("{stage}", locale === "en" ? "Quote" : "報價")],
      );
      expect(
        homeExamples({ ...d, projects: [], decisions: [], closedJobs: [] }, context, new Set()),
      ).toEqual([]);
      expect(homeExamples({ ...d, assistantEnabled: false }, context, new Set())).toEqual([]);
    });
  }
  it(`${locale}: stage chooses most jobs, earlier ties, permitted fallback and no closed jobs`, () => {
    const context = jobContext({ locale, capabilities: roleBundle("ORGANIZATION_ADMIN") });
    const quote = locale === "en" ? "Quote" : "報價";
    const inquiry = locale === "en" ? "Inquiry" : "詢問";
    const work = locale === "en" ? "Work" : "執行";
    const example = (label: string) => homeV2Copy(locale).stage.replace("{stage}", label);
    const d: HomeDesk = {
      ...desk(),
      decisions: [],
      closedJobs: [],
      projects: [
        project,
        { ...project, businessKey: "B" },
        { ...project, businessKey: "C", stage: "DESIGN" },
        ...Array.from({ length: 5 }, (_, i) => ({
          ...project,
          businessKey: `closed-${i}`,
          stage: "COMPLETE" as const,
        })),
      ],
    };
    expect(homeExamples(d, context, new Set())).toEqual([example(quote)]);
    const tied = {
      ...d,
      projects: [...d.projects, { ...project, businessKey: "D", stage: "DISCOVERY" as const }],
    };
    expect(homeExamples(tied, context, new Set())).toEqual([example(inquiry)]);
    const viewer = { ...context, capabilities: roleBundle("VIEWER") };
    expect(homeExamples(d, viewer, new Set())).toEqual([example(inquiry)]);
    expect(homeExamples({ ...d, projects: [project] }, viewer, new Set())).toEqual([]);
    expect(
      homeExamples({ ...d, projects: [{ ...project, stage: "COMPLETE" }] }, context, new Set()),
    ).toEqual([]);
    expect(
      homeExamples(
        {
          ...d,
          projects: [
            { ...project, stage: "CONSTRUCTION" },
            { ...project, businessKey: "E", stage: "HANDOVER" },
            project,
          ],
        },
        context,
        new Set(),
      ),
    ).toEqual([example(work)]);
  });
  it(`${locale}: visible finding tags and outline next steps for review and owner issue rows; DOM order`, () => {
    const d = { ...desk(), closedJobs: [] };
    d.decisions = [
      ...d.decisions,
      { key: "issue", kind: "ISSUE_QUOTE", project, claim },
      { key: "plain", kind: "REVIEW_QUOTE", project },
    ];
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      createElement(DecisionList, { words: companyWords(null), locale, desk: d }),
    );
    expect(host.querySelectorAll('[class*="attention"]').length).toBe(2);
    expect(host.querySelectorAll('a[class*="outline"]').length).toBe(4);
    const ownerAction = host.querySelectorAll("li")[2]!.querySelector("a")!;
    expect(ownerAction.textContent).toBe(locale === "en" ? "Review quote →" : "審查報價 →");
    expect(ownerAction.getAttribute("href")).toBe(`/${locale}/projects/JOB-A/quote`);
    expect(ownerAction.className).toContain("outline");
    host.innerHTML = renderToStaticMarkup(
      createElement(HomeDeskScreen, { words: companyWords(null), locale, outcome: d }),
    );
    expect(Array.from(host.querySelectorAll("h1, label, h2")).map((n) => n.textContent)).toEqual(
      locale === "en"
        ? ["What needs you today?", "Ask StrideBrain", "Needs you today4 items", "Jobs by stage"]
        : ["今天有哪些事需要您？", "詢問 StrideBrain", "今天需要您決定4 項", "各階段專案"],
    );
  });
  it(`${locale}: a non-visible claim has no finding tag, dark action or named example`, () => {
    const d: HomeDesk = {
      ...desk(),
      closedJobs: [],
      decisions: [
        {
          key: "issue",
          kind: "ISSUE_QUOTE",
          project,
          claim: { ...claim, value: { direction: "ALIGNED", variancePercent: "0.0" } },
        },
      ],
    };
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      createElement(DecisionList, { words: companyWords(null), locale, desk: d }),
    );
    expect(host.querySelector('[class*="attention"]')).toBeNull();
    expect(host.querySelector('a[class*="strong"]')).toBeNull();
    expect(host.querySelector("a")?.textContent).toBe(
      locale === "en" ? "Issue quote →" : "核發報價 →",
    );
    expect(host.querySelector("p")?.textContent).toBe(
      locale === "en"
        ? "The saved draft is ready to prepare for issue."
        : "草稿已儲存，可準備核發。",
    );
    const examples = homeExamples(
      d,
      jobContext({
        locale,
        role: "ORGANIZATION_ADMIN",
        capabilities: roleBundle("ORGANIZATION_ADMIN"),
      }),
      new Set(),
    );
    expect(examples.some((text) => text.includes(project.name))).toBe(false);
  });
  it(`${locale}: job-specific Home passes its project but no firm-wide examples`, () => {
    const d = { ...desk(), closedJobs: [], examples: ["Which jobs are in the Quote stage?"] };
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      createElement(HomeDeskScreen, {
        words: companyWords(null),
        locale,
        outcome: d,
        assistantConfigured: true,
        requestedProject: project.businessKey,
      }),
    );
    expect(host.querySelector('input[name="projectKey"]')?.getAttribute("value")).toBe(
      project.businessKey,
    );
    expect(
      host.querySelector('ul[aria-label="Example questions"], ul[aria-label="範例問題"]'),
    ).toBeNull();
    expect(host.querySelector("textarea")?.getAttribute("placeholder")).toBe(
      locale === "en" ? "What is this job's quote status?" : "這個專案的報價狀態如何？",
    );
    host.innerHTML = renderToStaticMarkup(
      createElement(HomeDeskScreen, {
        words: companyWords(null),
        locale,
        outcome: d,
        assistantConfigured: true,
      }),
    );
    expect(
      host.querySelector('ul[aria-label="Example questions"], ul[aria-label="範例問題"]'),
    ).not.toBeNull();
  });
}
it.each([
  ["2026-11-30T15:59:00Z", "2026-11-30"],
  ["2026-11-30T16:00:00Z", "2026-12-01"],
])("same firm date reaches header and economics at %s", async (instant, expected) => {
  const context = jobContext({
    role: "ORGANIZATION_ADMIN",
    capabilities: roleBundle("ORGANIZATION_ADMIN"),
  });
  const row = {
    id: "a",
    organizationId: context.organizationId,
    businessKey: "A",
    nameEn: "A",
    nameZhTw: "甲",
    status: "CLOSED",
    stage: "COMPLETE" as const,
  };
  const economics = new ClosedJobEconomicsService();
  const calculate = vi.spyOn(economics, "calculate").mockReturnValue(null);
  const service = new GetHomeDesk(
    {
      readHomeSettings: async () => ({ timezone: "Asia/Taipei", assistantEnabled: true }),
      listReadableProjects: async () => [row],
      listDecisionSources: async () => [],
      listComparedProjectIds: async () => [],
      listClosedJobs: async () => [{ ...row, completedAt: "2026-11-01", financials: {} as never }],
    },
    { execute: vi.fn() },
    () => new Date(instant),
    undefined,
    economics,
  );
  const result = await service.execute(context);
  expect(result.kind).toBe("AVAILABLE");
  if (result.kind !== "AVAILABLE") throw Error("required");
  expect(result.today).toBe(expected);
  expect(calculate).toHaveBeenCalledWith({}, expected);
  const html = renderToStaticMarkup(
    createElement(HomeDeskScreen, { words: companyWords(null), locale: "en", outcome: result }),
  );
  expect(html).toContain(homeContext(expected, 0, "en"));
});
it("example submits the same action; clearing is local, resets history and restores focus", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  calls.ask.mockClear();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      createElement(HomeChat, {
        locale: "en",
        variant: "home",
        examples: ["Which jobs are in the Quote stage?"],
      }),
    ),
  );
  await act(async () => (host.querySelector("ul button") as HTMLButtonElement).click());
  expect(calls.ask).toHaveBeenCalledTimes(1);
  expect(calls.ask.mock.calls[0]![1].get("message")).toBe("Which jobs are in the Quote stage?");
  expect(host.textContent).toContain("Saved answer");
  await act(async () =>
    Array.from(host.querySelectorAll("button"))
      .find((b) => b.textContent === "Clear conversation")!
      .click(),
  );
  expect(host.textContent).not.toContain("Saved answer");
  expect(document.activeElement).toBe(host.querySelector("textarea"));
  expect(calls.ask).toHaveBeenCalledTimes(1);
  expect(host.querySelector("ul button")).not.toBeNull();
  await act(async () => root.unmount());
  host.remove();
});
