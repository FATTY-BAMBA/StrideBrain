// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { companyWords } from "@/modules/localization/company-copy";
import { interiorTemplate, printTemplate } from "@/modules/trade-templates/domain/template";
import { firmListsCopy } from "@/modules/localization/firm-lists";
import { signInCopy } from "@/modules/localization/sign-in";
const state = vi.hoisted(() => ({ print: false, create: true }));
vi.mock("@/lib/server/company-copy", () => ({
  getCompanyWords: async () =>
    companyWords({ tradeTemplate: state.print ? printTemplate : interiorTemplate }),
}));
vi.mock("@/lib/server/require-page-identity", () => ({ requirePageIdentity: async () => {} }));
vi.mock("@/lib/server/request-timing", () => ({
  withRequestTiming: async (_p: string, _k: string, fn: () => unknown) => fn(),
}));
vi.mock("@/lib/server/runtime-context", () => ({
  resolveServerRuntimeContext: async () => ({
    capabilities: new Set(["client:read", ...(state.create ? ["project:create"] : [])]),
  }),
}));
vi.mock("@/lib/server/client-services", () => ({
  createClientServices: () => ({
    list: { execute: async () => ({ kind: "AVAILABLE", clients: [], hasMore: false }) },
  }),
}));
import ClientsPage from "@/app/[locale]/clients/page";

for (const print of [false, true]) {
  for (const locale of ["en", "zh-TW"] as const) {
    it.each([false, true])(
      `renders first-run clients for ${print ? "print" : "design"} / ${locale}, create=%s`,
      async (create) => {
        state.print = print;
        state.create = create;
        const html = renderToStaticMarkup(
          await ClientsPage({
            params: Promise.resolve({ locale }),
            searchParams: Promise.resolve({}),
          }),
        );
        const doc = new DOMParser().parseFromString(html, "text/html");
        expect(doc.querySelector("h2")?.textContent).toBe(
          locale === "en" ? "No clients yet." : "還沒有客戶。",
        );
        const description =
          locale === "en"
            ? `A client is added when you create ${print ? "an order" : "a job"}.`
            : `新增${print ? "訂單" : "專案"}時會一併建立客戶。`;
        expect(doc.body.textContent).toContain(description);
        const link = doc.querySelector(`a[href="/${locale}/projects/new"]`);
        expect(Boolean(link)).toBe(create);
        if (create)
          expect(link?.textContent).toBe(
            locale === "en" ? `New ${print ? "order" : "job"}` : `新增${print ? "訂單" : "專案"}`,
          );
      },
    );
    it(`keeps filtered clients unchanged for ${print ? "print" : "design"} / ${locale}`, async () => {
      state.print = print;
      state.create = true;
      const html = renderToStaticMarkup(
        await ClientsPage({
          params: Promise.resolve({ locale }),
          searchParams: Promise.resolve({ search: "missing" }),
        }),
      );
      const doc = new DOMParser().parseFromString(html, "text/html");
      expect(doc.querySelector("h2")?.textContent).toBe(
        locale === "en" ? "No records match these filters." : "沒有符合篩選的紀錄。",
      );
      expect(doc.querySelector(`a[href="/${locale}/clients"]`)?.textContent).toBe(
        locale === "en" ? "Clear filters" : "清除篩選",
      );
      expect(doc.querySelector(`a[href="/${locale}/projects/new"]`)).toBeNull();
      expect(html).not.toContain("A client is added");
      expect(html).not.toContain("時會一併建立客戶");
    });
    it(`uses company labels for ${print ? "print" : "design"} / ${locale}`, () => {
      const words = companyWords({ tradeTemplate: print ? printTemplate : interiorTemplate });
      expect(words(firmListsCopy, locale).title).toBe(
        locale === "en" ? "Choice lists" : "選項清單",
      );
      expect(words(firmListsCopy, locale).description).toBe(
        locale === "en"
          ? `Names and choices used by this company’s ${print ? "orders" : "jobs"} and quotes.`
          : `本公司${print ? "訂單" : "專案"}與報價使用的名稱及選項。`,
      );
      expect(words(signInCopy, locale).firms).toBe(
        locale === "en" ? "Choose a company" : "選擇公司",
      );
      expect(words(signInCopy, locale).switchFirm).toBe(
        locale === "en" ? "Switch company" : "切換公司",
      );
    });
  }
}
