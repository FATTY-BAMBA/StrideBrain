// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProjectListPage } from "@/modules/projects/application/get-project-list";
import { projectListQuery } from "@/modules/projects/domain/project-list-query";
import { stageGroups } from "@/modules/projects/domain/stage-groups";
const action = vi.hoisted(() => vi.fn());
vi.mock("@/app/[locale]/projects/actions", () => ({ updateProjectStageAction: action }));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => createElement("a", props, children),
}));
import { ProjectList } from "@/components/projects/project-list";
let root: Root, host: HTMLDivElement;
const project = {
  businessKey: "JOB",
  name: "Job one",
  nameEn: "Job one",
  nameZhTw: "專案一",
  active: true,
  stage: "DESIGN" as const,
  clientName: null,
  completedAt: null,
  nextStep: null,
};
function page(): ProjectListPage {
  return {
    kind: "AVAILABLE",
    query: projectListQuery({}),
    projects: [project, { ...project, businessKey: "JOB-2", name: "Job two" }],
    counts: stageGroups.map((group) => ({
      key: group.key,
      count: group.key === "inquiry" ? 2 : 0,
    })),
    total: 2,
    open: 2,
    closed: 0,
    matched: 2,
    hasMore: false,
    nextStepsUnavailable: false,
  };
}
async function render(outcome = page(), canUpdate = true) {
  await act(async () => {
    root.render(createElement(ProjectList, { locale: "en", outcome, canUpdate }));
  });
}
const triggers = () => [...host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")];
const click = async (button: HTMLElement) => act(async () => button.click());
const select = async (value: string) =>
  act(async () => {
    const input = host.querySelector<HTMLSelectElement>("select")!;
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
const submit = async () => act(async () => host.querySelector("form")!.requestSubmit());
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  action.mockReset().mockResolvedValue({ message: "updated" });
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
it("opens one panel, preserves real stage and disables unchanged group; Escape and Cancel restore focus", async () => {
  await render();
  await click(triggers()[0]!);
  expect(triggers()[0]!.getAttribute("aria-expanded")).toBe("true");
  expect(host.querySelectorAll("select option")).toHaveLength(4);
  expect(host.querySelector<HTMLSelectElement>("select")!.value).toBe("DISCOVERY");
  expect(host.querySelector<HTMLInputElement>('input[name="expectedStage"]')!.value).toBe("DESIGN");
  expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  const firstKey = host.querySelector<HTMLInputElement>('input[name="idempotencyKey"]')!.value;
  await click(triggers()[1]!);
  expect(host.querySelectorAll("form")).toHaveLength(1);
  expect(host.querySelector<HTMLInputElement>('input[name="businessKey"]')!.value).toBe("JOB-2");
  await act(async () => {
    host
      .querySelector("select")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(host.querySelector("form")).toBeNull();
  expect(document.activeElement).toBe(triggers()[1]);
  await click(triggers()[0]!);
  expect(host.querySelector<HTMLInputElement>('input[name="idempotencyKey"]')!.value).not.toBe(
    firstKey,
  );
  await click(
    [...host.querySelectorAll("button")].find((button) => button.textContent === "Cancel")!,
  );
  expect(document.activeElement).toBe(triggers()[0]);
  expect(action).not.toHaveBeenCalled();
});
it("submits the mapped stage to the existing action and keeps success/focus when the row leaves the view", async () => {
  await render();
  await click(triggers()[0]!);
  await select("QUOTE_REVIEW");
  await submit();
  expect(action).toHaveBeenCalledTimes(1);
  const form = action.mock.calls[0]![1] as FormData;
  expect(Object.fromEntries(form)).toMatchObject({
    businessKey: "JOB",
    expectedStage: "DESIGN",
    stage: "QUOTE_REVIEW",
    locale: "en",
  });
  expect(form.get("idempotencyKey")).toMatch(/^[0-9a-f-]{36}$/);
  expect(host.textContent).toContain('Moved "Job one" to Quote.');
  expect(host.querySelector("form")).toBeNull();
  expect(document.activeElement).toBe(triggers()[0]);
  await render({ ...page(), projects: [page().projects[1]!] });
  expect(document.activeElement?.textContent).toContain('Moved "Job one" to Quote.');
  expect(host.querySelector('[role="status"]')?.textContent).toContain('Moved "Job one" to Quote.');
  await act(async () => root.unmount());
  root = createRoot(host);
  await render();
  expect(host.textContent).not.toContain("Moved");
});
it("keeps conflicts visible in the open panel and does not offer controls to Viewer or on closed jobs", async () => {
  action.mockResolvedValue({ message: "conflict" });
  await render();
  await click(triggers()[0]!);
  await select("APPROVED");
  await submit();
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector("form")).not.toBeNull();
  expect(triggers()[0]?.getAttribute("aria-expanded")).toBe("true");
  await render(page(), false);
  expect(triggers()).toHaveLength(0);
  expect(host.querySelector("form")).toBeNull();
  await render({ ...page(), projects: [{ ...project, stage: "COMPLETE" }] });
  expect(triggers()).toHaveLength(0);
  expect(host.querySelector("form")).toBeNull();
});
it("preserves literal template-looking text in a job name", async () => {
  await render({ ...page(), projects: [{ ...project, name: "Literal {stage} $&" }] });
  await click(triggers()[0]!);
  await select("QUOTE_REVIEW");
  await submit();
  expect(host.querySelector('[role="status"]')?.textContent).toContain(
    'Moved "Literal {stage} $&" to Quote.',
  );
});

it("Escape on the open row's trigger closes the panel and retains focus without saving", async () => {
  await render();
  const trigger = triggers()[0]!;
  trigger.focus();
  await click(trigger);
  expect(document.activeElement).toBe(trigger);
  expect(host.querySelector("form")).not.toBeNull();
  await act(async () => {
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(host.querySelector("form")).toBeNull();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
  expect(action).not.toHaveBeenCalled();
});
