// @vitest-environment jsdom
import { createElement, act } from "react";
import { readFileSync } from "node:fs";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { projectNavigation, projectSurfaceHref } from "@/modules/navigation/project-navigation";
import { JobChatStateProvider } from "@/components/assistant/job-chat-state";
import { JobChatPanel } from "@/components/assistant/job-chat-panel";
import { HomeChat } from "@/components/assistant/home-chat";
import styles from "@/components/demo-value/home-chat.module.css";
const boundary = vi.hoisted(() => ({ path: "/en/projects/J", ask: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => boundary.path }));
vi.mock("@/app/[locale]/home-chat-actions", () => ({ askHomeAction: boundary.ask }));
vi.mock("@/app/[locale]/job-draft-actions", () => ({ draftJobFromHome: vi.fn() }));
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  boundary.ask.mockImplementation(async (state, form: FormData) => ({
    turns: [
      ...state.turns,
      {
        id: `answer-${state.turns.length + 1}`,
        role: "assistant",
        text: `Here is what the records show:\n\nJob J\nSaved finding one.\nSaved finding two.`,
        ai: true,
        aiSources: [
          {
            sourceId: "s",
            label: "Saved comparison",
            href: `/${form.get("locale")}/projects/J/compare`,
          },
        ],
      },
    ],
    context: {},
  }));
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
it.each(["en", "zh-TW"] as const)(
  "keeps the thread across job pages, collapses each page and clears on leaving (%s)",
  async (locale) => {
    const base = `/${locale}/projects/J`;
    async function page(path: string) {
      boundary.path = path;
      await act(() =>
        root.render(
          createElement(JobChatPanel, { key: "J", locale, projectKey: "J", canReadQuote: true }),
        ),
      );
    }
    await page(base);
    const toggle = () => host.querySelector<HTMLButtonElement>("button[aria-controls]")!;
    expect(toggle().textContent).toBe(locale === "en" ? "Ask about this job" : "詢問這個專案");
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    toggle().focus();
    expect(document.activeElement).toBe(toggle());
    expect(toggle().tabIndex).toBe(0);
    expect(host.textContent).not.toMatch(/Create a job|新增專案|建立專案/);
    expect(host.querySelector("textarea")?.placeholder).toBe(
      locale === "en" ? "What is this job's quote status?" : "這個專案的報價狀態如何？",
    );
    await act(() => toggle().click());
    const composer = host.querySelector<HTMLFormElement>("form")!;
    host.querySelector<HTMLTextAreaElement>("textarea")!.value = "What are the saved findings?";
    await act(() => composer.requestSubmit());
    expect((boundary.ask.mock.calls.at(-1)![1] as FormData).get("projectKey")).toBe("J");
    const answer = host.querySelector("article p")!;
    expect(answer.textContent).toBe("Here is what the records show:");
    expect(host.querySelector("article section strong")?.textContent).toBe("Job J");
    expect(
      [...host.querySelectorAll(`article .${styles.answerFact}`)].map((e) => e.textContent),
    ).toEqual(["Saved finding one.", "Saved finding two."]);
    expect(host.querySelector('a[href$="/compare"]')?.textContent).toBe("Saved comparison");
    for (const tab of projectNavigation.filter((item) => item.segment)) {
      await page(projectSurfaceHref(locale, "J", tab));
      expect(host.querySelector("section")!.hidden).toBe(false);
      expect(toggle().getAttribute("aria-expanded")).toBe("false");
      await act(() => toggle().click());
      expect(host.querySelector("article p")).toBe(answer);
    }
    await page(`${base}/ticket`);
    expect(host.querySelector("section")!.hidden).toBe(false);
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    await page(`${base}/evidence`);
    expect(host.querySelector("section")!.hidden).toBe(true);
    await act(() => root.render(createElement("p", {}, "Home")));
    await page(base);
    expect(host.querySelector("article")).toBeNull();
    // A different job key also mounts a fresh thread.
    await act(() =>
      root.render(createElement(JobChatPanel, { key: "K", locale, projectKey: "K" })),
    );
    expect(host.querySelector('input[name="projectKey"]')?.getAttribute("value")).toBe("K");
    expect(host.querySelector("article")).toBeNull();
  },
);
it.each(["en", "zh-TW"] as const)(
  "bounds only the job thread, names its keyboard region and scrolls new turns without stealing focus (%s)",
  async (locale) => {
    boundary.path = `/${locale}/projects/J`;
    await act(() => root.render(createElement(JobChatPanel, { locale, projectKey: "J" })));
    const toggle = host.querySelector<HTMLButtonElement>("button[aria-controls]")!;
    await act(() => toggle.click());
    const thread = host.querySelector<HTMLDivElement>('[role="region"]')!;
    expect(thread.getAttribute("aria-label")).toBe(
      locale === "en" ? "Conversation about this job" : "此專案的對話",
    );
    expect(thread.tabIndex).toBe(0);
    expect(thread.classList.contains(styles.jobThread!)).toBe(true);
    const css = readFileSync("src/components/demo-value/home-chat.module.css", "utf8");
    const rule = css.match(/\.jobThread\s*\{([^}]+)\}/)![1]!;
    expect(rule).toMatch(/max-height:\s*50vh/);
    expect(rule).toMatch(/overflow-y:\s*auto/);
    expect(rule).toMatch(/overscroll-behavior:\s*contain/);
    expect(css).toMatch(/\.jobThread:focus-visible\s*\{[^}]*outline:/);
    let height = 600;
    Object.defineProperty(thread, "scrollHeight", { get: () => height });
    for (let turn = 1; turn <= 2; turn++) {
      thread.scrollTop = 0;
      thread.focus();
      height += 200;
      host.querySelector<HTMLTextAreaElement>("textarea")!.value = `Question ${turn}`;
      await act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
      expect(thread.querySelectorAll("article")).toHaveLength(turn);
      expect(thread.scrollTop).toBe(height);
      expect(document.activeElement).toBe(thread);
    }
    await act(() => toggle.click());
    thread.scrollTop = 0;
    toggle.focus();
    await act(() => toggle.click());
    expect(thread.scrollTop).toBe(height);
    expect(document.activeElement).toBe(toggle);
  },
);
it("leaves Home's thread unbounded and does not automatically scroll it", async () => {
  await act(() => root.render(createElement(HomeChat, { locale: "en" })));
  const thread = host.querySelector<HTMLDivElement>('[aria-live="polite"]')!;
  expect(thread.className).toBe(styles.chatThread);
  expect(thread.hasAttribute("tabindex")).toBe(false);
  expect(thread.hasAttribute("role")).toBe(false);
  Object.defineProperty(thread, "scrollHeight", { value: 900 });
  host.querySelector<HTMLTextAreaElement>("textarea")!.value = "Question";
  await act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
  expect(thread.querySelectorAll("article")).toHaveLength(1);
  expect(thread.scrollTop).toBe(0);
  expect(thread.querySelector("article section strong")?.textContent).toBe("Job J");
  expect(thread.querySelectorAll(`.${styles.answerFact}`)).toHaveLength(2);
});

it.each(["en", "zh-TW"] as const)(
  "offers the Viewer an answerable stage example (%s)",
  async (locale) => {
    boundary.path = `/${locale}/projects/J`;
    await act(() =>
      root.render(createElement(JobChatPanel, { locale, projectKey: "J", canReadQuote: false })),
    );
    expect(host.querySelector("textarea")?.placeholder).toBe(
      locale === "en" ? "What stage is this job in?" : "這個專案目前在哪個階段？",
    );
  },
);

it.each(["en", "zh-TW"] as const)(
  "job and retry chips resubmit the original question, not the edited composer (%s)",
  async (locale) => {
    const original = locale === "en" ? "Xinyi store total?" : "信義店的報價總額是多少？";
    const name = locale === "en" ? "Xinyi Flagship Renovation" : "信義旗艦店裝修";
    boundary.ask.mockImplementationOnce(async () => ({
      context: {},
      turns: [
        {
          id: "assistant-1",
          role: "assistant",
          text: "Not found",
          ai: true,
          aiQuestionChips: [
            { label: name, question: original, confirmedProjectKey: "PRJ-XINYI-026" },
          ],
        },
      ],
    }));
    await act(() => root.render(createElement(HomeChat, { locale, projectKey: "PAGE" })));
    host.querySelector<HTMLTextAreaElement>("textarea")!.value = original;
    await act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
    const chip = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (b) => b.textContent === name,
    )!;
    expect(chip.tabIndex).toBe(0);
    chip.focus();
    expect(document.activeElement).toBe(chip);
    host.querySelector<HTMLTextAreaElement>("textarea")!.value = "A different edited question";
    boundary.ask.mockImplementationOnce(async () => ({
      context: {},
      turns: [
        {
          id: "assistant-2",
          role: "assistant",
          text: "Failed",
          ai: true,
          aiQuestionChips: [
            { label: "Retry", question: original, confirmedProjectKey: "PRJ-XINYI-026" },
          ],
        },
      ],
    }));
    await act(() => chip.click());
    let sent = boundary.ask.mock.calls.at(-1)![1] as FormData;
    expect(sent.get("message")).toBe(original);
    expect(sent.get("confirmedProjectKey")).toBe("PRJ-XINYI-026");
    expect(sent.get("projectKey")).toBe("PAGE");
    const retry = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (b) => b.textContent === "Retry",
    )!;
    await act(() => retry.click());
    sent = boundary.ask.mock.calls.at(-1)![1] as FormData;
    expect(sent.get("message")).toBe(original);
    expect(sent.get("confirmedProjectKey")).toBe("PRJ-XINYI-026");
  },
);

it.each(["home", "job"] as const)(
  "confirmed follow-up chip sends its key after one tap on %s",
  async (surface) => {
    const question = "信義店的報價未稅金額是多少？";
    boundary.ask.mockImplementationOnce(async () => ({
      context: {},
      turns: [
        {
          id: "a",
          role: "assistant",
          text: "Confirmed answer",
          ai: true,
          aiQuestionChips: [
            { label: question, question, confirmedProjectKey: "PRJ-XINYI-026" },
            {
              label: "信義店的階段是什麼？",
              question: "信義店的階段是什麼？",
              confirmedProjectKey: "PRJ-XINYI-026",
            },
          ],
        },
      ],
    }));
    const error = vi.spyOn(console, "error");
    await act(() =>
      root.render(
        surface === "home"
          ? createElement(HomeChat, { locale: "zh-TW" })
          : createElement(JobChatPanel, {
              locale: "zh-TW",
              projectKey: "PAGE",
              canReadQuote: true,
            }),
      ),
    );
    if (surface === "job")
      await act(() => host.querySelector<HTMLButtonElement>("button[aria-controls]")!.click());
    host.querySelector<HTMLTextAreaElement>("textarea")!.value = "信義店的報價總計是多少？";
    await act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
    const chip = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (b) => b.textContent === question,
    )!;
    await act(() => chip.click());
    const sent = boundary.ask.mock.calls.at(-1)![1] as FormData;
    expect(sent.get("message")).toBe(question);
    expect(sent.get("confirmedProjectKey")).toBe("PRJ-XINYI-026");
    expect(sent.get("projectKey")).toBe(surface === "job" ? "PAGE" : null);
    expect(error.mock.calls.some((args) => /same key|unique.*key/i.test(String(args[0])))).toBe(
      false,
    );
  },
);

it("keeps saved replies when the header slot remounts on another job tab, and clears when the job layout leaves", async () => {
  async function tab(key: string) {
    boundary.path = `/en/projects/J${key === "overview" ? "" : "/quote"}`;
    await act(() =>
      root.render(
        createElement(
          JobChatStateProvider,
          null,
          createElement(JobChatPanel, { key, locale: "en", projectKey: "J" }),
        ),
      ),
    );
  }
  await tab("overview");
  await act(() => host.querySelector<HTMLButtonElement>("button[aria-controls]")!.click());
  host.querySelector<HTMLTextAreaElement>("textarea")!.value = "Saved findings?";
  await act(() => host.querySelector<HTMLFormElement>("form")!.requestSubmit());
  expect(host.textContent).toContain("Saved finding one.");
  await tab("quote");
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
  await act(() => host.querySelector<HTMLButtonElement>("button[aria-controls]")!.click());
  expect(host.textContent).toContain("Saved finding one.");
  await act(() => root.render(createElement("p", {}, "Home")));
  await tab("overview");
  expect(host.querySelector("article")).toBeNull();
});

it("keys the shared job conversation by the authorized membership", () => {
  const layout = readFileSync("src/app/[locale]/projects/[projectKey]/layout.tsx", "utf8");
  expect(layout).toContain("key={`${locale}:${projectKey}:${member.id}`}");
});
