// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { jobContext } from "../projects/job-fixture";
import { getCatalog } from "@/modules/localization/catalog";
import { projectNavigation, projectSurfaceHref } from "@/modules/navigation/project-navigation";
import type { Locale } from "@/modules/localization/config";
import styles from "@/components/assistant/job-chat-panel.module.css";
import ui from "@/components/ui/ui.module.css";
import { PageHeader } from "@/components/ui/page-header";
const boundary = vi.hoisted(() => ({
  path: "",
  context: vi.fn(),
  policy: vi.fn(),
  workspace: vi.fn(),
  quote: vi.fn(),
  issue: vi.fn(),
  actions: vi.fn(),
  savedComparison: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  usePathname: () => boundary.path,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
  notFound: () => {
    throw Error("FRAMEWORK_404");
  },
}));
vi.mock("@/lib/server/runtime-context", () => ({ resolveServerRuntimeContext: boundary.context }));
vi.mock("@/lib/server/project-header-service", () => ({ readProjectHeader: boundary.policy }));
vi.mock("@/lib/server/project-workspace-services", () => ({
  createProjectWorkspaceService: () => ({ execute: boundary.workspace }),
}));
vi.mock("@/lib/server/project-write-services", () => ({
  createProjectWriteServices: () => ({ siteAddress: { read: vi.fn().mockResolvedValue(null) } }),
}));
vi.mock("@/lib/server/quote-draft-services", () => ({
  createQuoteDraftServices: () => ({ read: { execute: boundary.quote } }),
}));
vi.mock("@/lib/server/quote-issue-services", () => ({
  createQuoteIssueServices: () => ({ read: { execute: boundary.issue } }),
}));
vi.mock("@/lib/server/comparison-services", () => ({
  createComparisonServices: () => ({ getHomeComparison: { execute: boundary.savedComparison } }),
}));
vi.mock("@/lib/server/internal-review-services", () => ({
  createInternalReviewServices: () => ({ listProjectActions: boundary.actions }),
}));
vi.mock("@/components/projects/project-workspace-overview", () => ({
  ProjectWorkspaceOverview: () =>
    createElement(
      "section",
      {},
      createElement(PageHeader, { context: "Project", title: "Available overview" }),
      createElement("p", {}, "Overview facts"),
    ),
}));
vi.mock("@/app/[locale]/home-chat-actions", () => ({ askHomeAction: vi.fn() }));
vi.mock("@/app/[locale]/job-draft-actions", () => ({ draftJobFromHome: vi.fn() }));
import JobLayout from "@/app/[locale]/projects/[projectKey]/layout";
import Overview from "@/app/[locale]/projects/[projectKey]/[[...surface]]/page";
import Quote from "@/app/[locale]/projects/[projectKey]/quote/page";
import Compare from "@/app/[locale]/projects/[projectKey]/compare/page";
import { WorkspaceShell } from "@/components/shell/workspace-shell";

beforeEach(() => {
  boundary.context.mockResolvedValue(jobContext());
  boundary.policy.mockResolvedValue({
    businessKey: "J",
    nameEn: "Business cards",
    nameZhTw: "商品卡",
    stage: "QUOTE_REVIEW",
    status: "ACTIVE",
    state: "READY",
    clientEn: "Client",
    clientZhTw: "客戶",
    templateSnapshot: null,
  });
  boundary.workspace.mockResolvedValue({
    kind: "AVAILABLE",
    workspace: { project: { stage: "QUOTE_REVIEW" } },
  });
  boundary.quote.mockResolvedValue({ kind: "UNAVAILABLE" });
  boundary.issue.mockResolvedValue({ kind: "UNAVAILABLE" });
  boundary.actions.mockResolvedValue({ kind: "ACTION_NOT_AUTHORIZED", requestId: "" });
});
async function page(locale: Locale, segment: string) {
  const params = Promise.resolve({ locale, projectKey: "J", surface: segment ? [segment] : [] });
  return segment === "quote"
    ? Quote({ params })
    : segment === "compare"
      ? Compare({ params, searchParams: Promise.resolve({ outcome: "UNAVAILABLE" }) })
      : Overview({ params, searchParams: Promise.resolve({}) });
}
async function composed(locale: Locale, child: ReactNode) {
  const layout = await JobLayout({
    children: child,
    params: Promise.resolve({ locale, projectKey: "J" }),
  });
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    WorkspaceShell({ locale, catalog: getCatalog(locale), children: layout }),
  );
  return host;
}
it.each(["en", "zh-TW"] as const)(
  "places the single header action before the single nav on each of the four page bodies (%s)",
  async (locale) => {
    for (const tab of projectNavigation) {
      boundary.path = projectSurfaceHref(locale, "J", tab);
      const host = await composed(locale, await page(locale, tab.segment));
      const nav = host.querySelector(
        `nav[aria-label="${locale === "en" ? "Project workspace navigation" : "專案工作區導覽"}"]`,
      )!;
      expect(
        host.querySelectorAll(`nav[aria-label="${nav.getAttribute("aria-label")}"]`),
      ).toHaveLength(1);
      expect(host.querySelectorAll("h1")).toHaveLength(1);
      expect(host.querySelector("h1")?.textContent).toContain(
        locale === "en" ? "Business cards" : "商品卡",
      );
      const header = nav.previousElementSibling!;
      expect(header.tagName).toBe("HEADER");
      const panel = header.querySelector(`.${styles.panel}`)!;
      expect(panel.getAttribute("aria-label")).toBe(
        locale === "en" ? "Ask about this job" : "詢問這個專案",
      );
      expect(panel.hasAttribute("hidden")).toBe(false);
      expect(header.contains(panel)).toBe(true);
      const body = nav.closest(`.${styles.body}`)!;
      expect(body).not.toBeNull();
      expect(body.firstElementChild).not.toBeNull();
      expect(body.querySelectorAll("nav[aria-label]")).toHaveLength(1);
      expect(nav.querySelector('[aria-current="page"]')?.getAttribute("href")).toBe(boundary.path);
      expect(host.querySelectorAll('textarea[name="message"]')).toHaveLength(1);
      expect(panel.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
    }
    // The available overview branch no longer owns a second nav either.
    boundary.workspace.mockResolvedValue({
      kind: "AVAILABLE",
      workspace: { project: { stage: "QUOTE_REVIEW" } },
    });
    boundary.path = `/${locale}/projects/J`;
    const available = await composed(locale, await page(locale, ""));
    expect(available.textContent).toContain("Available overview");
    expect(
      available.querySelectorAll(
        'nav[aria-label$="workspace navigation"],nav[aria-label="專案工作區導覽"]',
      ),
    ).toHaveLength(1);
  },
);
function rule(path: string, selector: string) {
  const css = readFileSync(path, "utf8");
  const declaration = css.match(new RegExp(`\\.${selector}\\s*\\{([^}]+)\\}`))?.[1];
  if (!declaration) throw new Error(`Missing .${selector} rule`);
  return declaration;
}
it.each([false, true])(
  "keeps the left-aligned shared column independent of stylesheet order (ui last: %s)",
  async (uiLast) => {
    boundary.path = "/en/projects/J";
    const bodyRule = rule("src/components/assistant/job-chat-panel.module.css", "body");
    expect(bodyRule).toMatch(/width:\s*min\(100%, var\(--list-width\)\)/);
    expect(bodyRule).toMatch(/margin-inline:\s*0/);
    expect(bodyRule).not.toMatch(/(?:font|gap|padding|line-height):/);
    const panelRules = `.${styles.body} {${bodyRule}}`;
    const uiRule = `.${ui.page} {${rule("src/components/ui/ui.module.css", "page")}}`;
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const sheet = document.createElement("style");
    sheet.textContent = [tokens, ...(uiLast ? [panelRules, uiRule] : [uiRule, panelRules])].join(
      "\n",
    );
    const host = await composed("en", await page("en", ""));
    document.head.append(sheet);
    document.body.append(host);
    try {
      const body = host.querySelector<HTMLElement>(`.${styles.body}`)!;
      expect(body.classList.contains(ui.page!)).toBe(false);
      expect(parseFloat(getComputedStyle(body).marginInline)).toBe(0);
      expect(tokens).toMatch(/--list-width:\s*1280px/);
      expect(tokens).toMatch(/--page-width:\s*1120px/);
    } finally {
      host.remove();
      sheet.remove();
    }
  },
);
it.each(["signed out", "no capability", "no policy"])(
  "the shared job boundary returns a non-disclosing 404 before tabs for %s",
  async (scenario) => {
    if (scenario === "signed out") boundary.context.mockResolvedValue(null);
    if (scenario === "no capability")
      boundary.context.mockResolvedValue(jobContext({ capabilities: new Set() }));
    if (scenario === "no policy") boundary.policy.mockResolvedValue(null);
    await expect(composed("zh-TW", createElement("p", {}, "Child"))).rejects.toThrow(
      "FRAMEWORK_404",
    );
  },
);

it.each(["en", "zh-TW"] as const)(
  "closed-job comparison has no run control (%s)",
  async (locale) => {
    boundary.workspace.mockResolvedValue({
      kind: "AVAILABLE",
      workspace: { project: { stage: "COMPLETE" } },
    });
    boundary.savedComparison.mockResolvedValue({ kind: "NOT_RUN" });
    for (const search of [{}, { outcome: "UNAVAILABLE" }]) {
      const child = await Compare({
        params: Promise.resolve({ locale, projectKey: "J" }),
        searchParams: Promise.resolve(search),
      });
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(child);
      expect(host.querySelector("h1")).not.toBeNull();
      expect(host.querySelector("form")).toBeNull();
    }
  },
);

it.each(["lookup", "session"])(
  "propagates %s failure to the retry boundary, never 404",
  async (kind) => {
    if (kind === "lookup") boundary.policy.mockRejectedValue(Error("temporary"));
    else boundary.context.mockRejectedValue(Error("temporary"));
    await expect(composed("zh-TW", createElement("p", {}, "Child"))).rejects.toThrow("temporary");
  },
);

it.each(["en", "zh-TW"] as const)(
  "keeps comparison run and retry in the tab heading action row (%s)",
  async (locale) => {
    for (const search of [{}, { outcome: "UNAVAILABLE" }]) {
      const child = await Compare({
        params: Promise.resolve({ locale, projectKey: "J" }),
        searchParams: Promise.resolve(search),
      });
      const host = await composed(locale, child);
      const form = host
        .querySelector(`header.${ui.tabHeader} form input[name="projectKey"][value="J"]`)
        ?.closest("form");
      expect(form).not.toBeNull();
      expect(form?.closest("header")?.querySelector("h2")).not.toBeNull();
      expect(form?.querySelector('button[type="submit"]')).not.toBeNull();
    }
  },
);
