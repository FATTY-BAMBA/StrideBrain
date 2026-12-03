// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { stageGroup } from "@/modules/projects/domain/stage-groups";
const state = vi.hoisted(() => ({ get: vi.fn(), jobs: vi.fn(), quotes: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => createElement("a", props, children),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/server/runtime-context", () => ({
  resolveServerRuntimeContext: async () => ({
    capabilities: new Set(["client:read", "project:read"]),
  }),
}));
vi.mock("@/lib/server/client-services", () => ({
  createClientServices: () => ({ get: { execute: state.get }, jobs: { execute: state.jobs } }),
}));
vi.mock("@/lib/server/quote-list-services", () => ({
  createQuoteListService: () => ({ execute: state.quotes }),
}));
vi.mock("@/components/clients/client-details-form", () => ({ ClientDetailsForm: () => null }));
vi.mock("@/components/quotes/quote-list-table", () => ({ QuoteListTable: () => null }));
import ClientPage from "@/app/[locale]/clients/[clientKey]/page";
it.each(["en", "zh-TW"] as const)(
  "shows the five group names on client jobs in %s",
  async (locale) => {
    state.get.mockResolvedValue({
      kind: "AVAILABLE",
      client: { businessKey: "CLIENT", nameEn: "Client", nameZhTw: "客戶" },
    });
    const jobs = ["DESIGN", "PROCUREMENT", "HANDOVER"] as const;
    state.jobs.mockResolvedValue({
      kind: "AVAILABLE",
      jobs: jobs.map((stage) => ({ businessKey: stage, name: `Job ${stage}`, stage })),
      hasMore: false,
    });
    state.quotes.mockResolvedValue({ kind: "AVAILABLE", rows: [], hasMore: false });
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      await ClientPage({
        params: Promise.resolve({ locale, clientKey: "CLIENT" }),
        searchParams: Promise.resolve({}),
      }),
    );
    for (const stage of jobs)
      expect(
        host.querySelector(`a[href$="/${stage}"]`)?.closest("li")?.querySelector("span")
          ?.textContent,
      ).toBe(`${stage} · ${stageGroup(stage)[locale]}`);
  },
);
