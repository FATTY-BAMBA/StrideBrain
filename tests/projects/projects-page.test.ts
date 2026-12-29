// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectListPage } from "@/modules/projects/application/get-project-list";
import { stageGroups } from "@/modules/projects/domain/stage-groups";
import { projectListQuery } from "@/modules/projects/domain/project-list-query";
import { projectListCopy } from "@/modules/localization/project-list";
const boundary = vi.hoisted(() => ({ resolve: vi.fn(), execute: vi.fn(), factory: vi.fn() }));
vi.mock("@/lib/server/runtime-context", () => ({ resolveServerRuntimeContext: boundary.resolve }));
vi.mock("@/lib/server/project-list-services", () => ({
  createPagedProjectListService: boundary.factory,
}));
vi.mock("next/navigation", () => ({
  notFound() {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => createElement("a", props, children),
}));
import ProjectsPage from "@/app/[locale]/projects/page";
import { ProjectList } from "@/components/projects/project-list";
const trusted: RuntimeContext = {
  requestId: "request",
  userId: "mei",
  membershipId: "membership",
  organizationId: "org_horizon",
  role: "PROJECT_MANAGER_ESTIMATOR",
  capabilities: new Set(["project:read"]),
  assignedProjectIds: new Set(["prj_xinyi_026"]),
  locale: "en",
  dataMode: "DEMO_SYNTHETIC",
};
function page(overrides: Partial<ProjectListPage> = {}): ProjectListPage {
  return {
    kind: "AVAILABLE",
    query: projectListQuery({}),
    projects: [
      {
        businessKey: "PRJ-XINYI-026",
        name: "Xinyi job",
        nameEn: "Xinyi job",
        nameZhTw: "信義專案",
        active: true,
        stage: "QUOTE_REVIEW",
        clientName: null,
        completedAt: null,
        nextStep: null,
      },
    ],
    counts: stageGroups.map((group) => ({ key: group.key, count: group.key === "quote" ? 1 : 0 })),
    total: 1,
    open: 1,
    closed: 0,
    matched: 1,
    hasMore: false,
    nextStepsUnavailable: false,
    ...overrides,
  };
}
function render(element: ReactNode) {
  const host = document.createElement("main");
  host.innerHTML = renderToStaticMarkup(element);
  document.body.append(host);
  return host;
}
beforeEach(() => {
  document.body.replaceChildren();
  boundary.resolve.mockReset().mockResolvedValue(trusted);
  boundary.execute.mockReset().mockResolvedValue(page());
  boundary.factory.mockReset().mockReturnValue({ execute: boundary.execute });
});
describe("Projects page", () => {
  it.each(["en", "zh-TW"] as const)(
    "renders one semantic table, named links and native search in %s",
    async (locale) => {
      const name = locale === "en" ? "Xinyi Flagship Renovation" : "信義旗艦店裝修";
      boundary.execute.mockResolvedValue(page({ projects: [{ ...page().projects[0]!, name }] }));
      const host = render(await ProjectsPage({ params: Promise.resolve({ locale }) }));
      expect(boundary.execute).toHaveBeenCalledExactlyOnceWith(
        { ...trusted, locale },
        projectListQuery({}),
      );
      const link = host.querySelector<HTMLAnchorElement>(
        `a[href="/${locale}/projects/PRJ-XINYI-026"]`,
      )!;
      expect(link.textContent).toBe(name);
      expect(link.tabIndex).toBe(0);
      link.focus();
      expect(document.activeElement).toBe(link);
      expect(link.closest("tr")?.querySelector('th[scope="row"]')?.textContent).toContain(name);
      expect(link.querySelector("button,input,a")).toBeNull();
      expect(link.hasAttribute("onclick")).toBe(false);
      expect(host.querySelectorAll("table")).toHaveLength(1);
      expect(host.querySelector("caption")?.textContent).toBeTruthy();
      expect(host.querySelectorAll('thead th[scope="col"]')).toHaveLength(4);
      expect(host.querySelector("thead th:last-child span")?.textContent).toBe(
        projectListCopy(locale).action,
      );
      expect(host.querySelector('form[role="search"]')?.getAttribute("method")).toBe("get");
      expect(host.querySelector('label[for="project-search"]')?.textContent).toBe(
        projectListCopy(locale).search,
      );
      expect(host.querySelector('input[name="search"]')?.getAttribute("maxlength")).toBe("100");
      expect(host.querySelectorAll("nav a")).toHaveLength(6);
      expect(host.querySelector('nav a[aria-current="page"]')?.getAttribute("href")).toBe(
        `/${locale}/projects`,
      );
      expect(host.textContent).not.toMatch(
        /ACTIVE|QUOTE_REVIEW|programmeWeeks|Horizon Atelier|禾序空間|NT\$/,
      );
    },
  );
  it.each([null, undefined])("does not query when identity is unavailable: %s", async (value) => {
    boundary.resolve.mockResolvedValue(value);
    const host = render(await ProjectsPage({ params: Promise.resolve({ locale: "en" }) }));
    expect(boundary.factory).not.toHaveBeenCalled();
    expect(host.querySelector("a")).toBeNull();
    expect(host.textContent).not.toMatch(/Xinyi|Horizon|PRJ-/);
  });
  it("contains failed identity resolution and rejects invalid locale", async () => {
    boundary.resolve.mockRejectedValue(Error("private details"));
    const host = render(await ProjectsPage({ params: Promise.resolve({ locale: "zh-TW" }) }));
    expect(host.textContent).toContain("目前沒有可開啟的專案");
    expect(host.textContent).not.toMatch(/private|信義|禾序|PRJ-/);
    expect(boundary.factory).not.toHaveBeenCalled();
    boundary.resolve.mockClear();
    await expect(ProjectsPage({ params: Promise.resolve({ locale: "foreign" }) })).rejects.toThrow(
      "NOT_FOUND",
    );
    expect(boundary.resolve).not.toHaveBeenCalled();
  });
  it("ignores browser firm, role and project selectors", async () => {
    await ProjectsPage({
      params: Promise.resolve({ locale: "en" }),
      searchParams: Promise.resolve({
        organizationId: "org_northern",
        role: "ORGANIZATION_ADMIN",
        projectKey: "PRJ-NORTH-001",
      }),
    });
    expect(boundary.execute).toHaveBeenCalledExactlyOnceWith(trusted, projectListQuery({}));
  });
  it("encodes job keys and displays closed rows without stage controls", () => {
    const outcome = page({
      query: projectListQuery({ group: "closed" }),
      projects: [
        {
          ...page().projects[0]!,
          businessKey: "PROJECT/one?role=admin",
          stage: "COMPLETE",
          completedAt: "2026-02-10",
        },
      ],
    });
    const host = render(createElement(ProjectList, { locale: "zh-TW", outcome, canUpdate: true }));
    expect(host.querySelector("a")?.getAttribute("href")).toBe(
      "/zh-TW/projects/PROJECT%2Fone%3Frole%3Dadmin",
    );
    expect(host.querySelectorAll("thead th")).toHaveLength(2);
    expect(host.querySelector("form")).toBeNull();
    expect(host.textContent).toContain("2026-02-10");
    const english = render(createElement(ProjectList, { locale: "en", outcome }));
    expect(english.textContent).toContain("2026-02-10");
  });
  it("uses Home's decorative right arrow on the next-step link", () => {
    const project = page().projects[0]!;
    const outcome = page({
      projects: [{ ...project, nextStep: { key: "issue", kind: "ISSUE_QUOTE", project } }],
    });
    const host = render(createElement(ProjectList, { locale: "en", outcome }));
    const link = [...host.querySelectorAll("a")].find((node) =>
      node.textContent?.includes("Open quote"),
    )!;
    expect(link.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe("→");
    expect(link.querySelector("svg")).toBeNull();
  });
  it("shows creation and write controls only for trusted capabilities", async () => {
    const viewer = render(await ProjectsPage({ params: Promise.resolve({ locale: "en" }) }));
    expect(viewer.querySelector('select[name="stage"]')).toBeNull();
    expect(viewer.querySelector('a[href$="/new"]')).toBeNull();
    boundary.resolve.mockResolvedValue({
      ...trusted,
      capabilities: new Set(["project:read", "project:create", "project:update"]),
      dataMode: "TENANT_PRIVATE",
    });
    const owner = render(await ProjectsPage({ params: Promise.resolve({ locale: "en" }) }));
    expect(owner.querySelector('a[href="/en/projects/new"]')).not.toBeNull();
    expect(owner.querySelectorAll('button[aria-expanded="false"]')).toHaveLength(1);
    expect(owner.querySelector('select[name="stage"]')).toBeNull();
    expect(owner.querySelector('option[value="COMPLETE"]')).toBeNull();
  });
  it.each(["en", "zh-TW"] as const)(
    "shows first-job and no-access empty states without filters in %s",
    async (locale) => {
      boundary.execute.mockResolvedValue(page({ projects: [], total: 0, open: 0, matched: 0 }));
      const noAccess = render(await ProjectsPage({ params: Promise.resolve({ locale }) }));
      expect(noAccess.textContent).toContain(projectListCopy(locale).noAccess);
      expect(noAccess.querySelector("nav,form,table")).toBeNull();
      boundary.resolve.mockResolvedValue({
        ...trusted,
        capabilities: new Set(["project:read", "project:create"]),
      });
      const owner = render(await ProjectsPage({ params: Promise.resolve({ locale }) }));
      expect(owner.textContent).toContain(projectListCopy(locale).first);
      expect(owner.querySelector("header a")).toBeNull();
      expect(owner.querySelectorAll('a[href$="/new"]')).toHaveLength(1);
    },
  );
  it("search ignores group, escapes visible text, keeps paging and clears filters", async () => {
    const search = "<script>bad</script>",
      query = projectListQuery({ search, group: "closed", page: "2" });
    boundary.execute.mockResolvedValue(page({ query, projects: [], matched: 0 }));
    const host = render(
      await ProjectsPage({
        params: Promise.resolve({ locale: "en" }),
        searchParams: Promise.resolve({ search, group: "closed", page: "2" }),
      }),
    );
    expect(host.querySelector("nav [aria-current]")).toBeNull();
    // Only the static pre-hydration listener from a toolbar with no user input is allowed.
    boundary.execute.mockResolvedValue(page());
    const clean = render(
      await ProjectsPage({
        params: Promise.resolve({ locale: "en" }),
        searchParams: Promise.resolve({}),
      }),
    );
    const listener = clean.querySelector("form > script")!;
    expect(listener.textContent).not.toContain("bad");
    expect(Array.from(host.querySelectorAll("script"), (script) => script.outerHTML)).toEqual([
      listener.outerHTML,
    ]);
    expect(host.querySelector<HTMLInputElement>('input[name="search"]')?.value).toBe(search);
    expect(host.textContent).toContain(search);
    expect(host.textContent).toContain("No job matches");
    expect(host.querySelector('a[href*="page=1"]')?.getAttribute("href")).toContain(
      "search=%3Cscript%3E",
    );
    expect(host.querySelector('a[href="/en/projects?group=closed"]')).not.toBeNull();
  });
  it("keeps jobs and dashes with a status notice when next steps fail", () => {
    const host = render(
      createElement(ProjectList, { locale: "en", outcome: page({ nextStepsUnavailable: true }) }),
    );
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      "Next steps cannot be shown right now.",
    );
    expect(host.textContent).toContain("Xinyi job");
    expect(host.textContent).toContain("Nothing waiting");
  });
});
it("preserves template-looking search text rather than substituting it as a count", async () => {
  const search = "{n}";
  boundary.execute.mockResolvedValue(
    page({ query: projectListQuery({ search }), projects: [], matched: 0 }),
  );
  const host = render(
    await ProjectsPage({
      params: Promise.resolve({ locale: "en" }),
      searchParams: Promise.resolve({ search }),
    }),
  );
  expect(host.textContent).toContain('Results for "{n}": 0 jobs');
});
