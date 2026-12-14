// @vitest-environment jsdom
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Field, optionalLabel } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { FormGrid } from "@/components/ui/form-grid";
import { FirmDetailsForm } from "@/components/quote-issue/firm-details-form";
import { emptyFirmDetails } from "@/modules/quote-issue/domain/contracts";
import {
  screenDate,
  screenDateTime,
  screenFileSize,
  screenFileType,
} from "@/modules/localization/screen-format";
vi.mock("@/app/[locale]/projects/[projectKey]/quote/issue-actions", () => ({
  quoteIssueMutationAction: vi.fn(),
}));
it.each([
  [0, "—"],
  [1, "1 KB"],
  [1023, "1 KB"],
  [1024, "1 KB"],
  [607232, "593 KB"],
  [1048575, "1 MB"],
  [1258291, "1.2 MB"],
  [41943040, "40 MB"],
  [52428800, "50 MB"],
  [1536, "2 KB"],
] as const)("formats %i bytes as %s", (bytes, expected) =>
  expect(screenFileSize(bytes)).toBe(expected),
);
it("formats file types, missing sizes and dates independently of language/browser timezone", () => {
  expect(screenFileSize(null)).toBe("—");
  expect(screenFileType("image/jpeg")).toBe("JPG");
  expect(`${screenFileType("application/pdf")} · ${screenFileSize(607232)}`).toBe("PDF · 593 KB");
  expect(screenDate("2026-12-11", "America/Los_Angeles")).toBe("2026-12-11");
  expect(screenDateTime("2026-12-10T16:49:33Z", "Asia/Taipei")).toBe("2026-12-11 00:49");
  expect(screenDateTime("2026-12-10T16:49:33Z", "America/Los_Angeles")).toBe("2026-12-10 08:49");
});
it("keeps native GET and the filter button in server HTML", () => {
  const html = renderToStaticMarkup(
    h(ListToolbar, {
      loadingLabel: "Loading",
      children: [
        h(Field, {
          key: "status",
          as: "select",
          id: "status",
          label: "Status",
          name: "status",
          children: h("option", { value: "DRAFT" }, "Draft"),
        }),
        h("button", { key: "apply", type: "submit", "data-filter-submit": true }, "Filter"),
      ],
    }),
  );
  expect(html).toContain('method="get"');
  expect(html).toContain('data-enhanced="false"');
  expect(html).toContain('data-filter-submit="true"');
});
it("submits selects once, never searches while typing, and keeps search submit", async () => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const submit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => {});
  await act(async () =>
    root.render(
      h(ListToolbar, {
        loadingLabel: "Loading",
        children: [
          h("input", { key: "q", name: "search" }),
          h("select", { key: "s", name: "status", children: h("option", {}, "Draft") }),
          h("button", { key: "go", type: "submit" }, "Search"),
        ],
      }),
    ),
  );
  expect(host.querySelector("form")?.dataset.enhanced).toBe("true");
  await act(async () =>
    host.querySelector("input")!.dispatchEvent(new Event("input", { bubbles: true })),
  );
  expect(submit).not.toHaveBeenCalled();
  await act(async () =>
    host.querySelector("select")!.dispatchEvent(new Event("change", { bubbles: true })),
  );
  expect(submit).toHaveBeenCalledTimes(1);
  expect(host.querySelector("button")?.textContent).toBe("Search");
  await act(async () => root.unmount());
  submit.mockRestore();
  host.remove();
});
it.each(["zh-TW", "en"] as const)("uses one optional marker and readonly facts in %s", (locale) => {
  expect(optionalLabel("Name", locale, false)).toBe("Name");
  const field = renderToStaticMarkup(
    h(Field, { id: "name", label: "Name", optional: true, locale }),
  );
  expect(field).toContain(locale === "en" ? "Name (optional)" : "Name（選填）");
  const readonly = renderToStaticMarkup(
    h(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: false }),
  );
  expect(readonly).toContain("<dl");
  expect(readonly).not.toMatch(/<(input|textarea|select|form)\b/);
  const edit = renderToStaticMarkup(
    h(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: true }),
  );
  // Every field remains present; the locale-specific legal name is first in the grid.
  const dom = document.createElement("div");
  dom.innerHTML = edit;
  const labels = [...dom.querySelectorAll("label")].map((e) => e.textContent);
  expect(labels[0]).toContain(locale === "en" ? "English" : "繁體中文");
});
it("renders worded tones and semantic form grids", () => {
  for (const tone of ["neutral", "information", "warning", "positive", "danger", "final"] as const)
    expect(renderToStaticMarkup(h(Badge, { tone, label: "Readable state" }))).toContain(
      "Readable state",
    );
  expect(
    renderToStaticMarkup(h(FormGrid, { children: h(Field, { id: "x", label: "Name" }) })),
  ).toContain('for="x"');
});

import { ClientDetailsForm } from "@/components/clients/client-details-form";
import { TemplateSettings } from "@/components/trade-templates/template-settings";
import { printTemplate } from "@/modules/trade-templates/domain/template";
vi.mock("@/app/[locale]/clients/actions", () => ({ updateClientAction: vi.fn() }));
vi.mock("@/app/[locale]/settings/template/actions", () => ({ saveTemplateAction: vi.fn() }));
it.each(["en", "zh-TW"] as const)(
  "orders client and template names in %s and keeps readonly views as facts",
  (locale) => {
    const client = {
      businessKey: "C-TEST",
      nameEn: "Synthetic",
      nameZhTw: "合成客戶",
      clientType: "TEST",
      contactPerson: "",
      phone: "",
      email: "",
      address: "",
      taxId: "",
      note: "",
      active: true,
      updatedAt: "2026-12-13T00:00:00Z",
    };
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      h(ClientDetailsForm, { client, clientTypes: [], locale, canEdit: true }),
    );
    expect(host.querySelector("input")?.getAttribute("name")).toBe(
      locale === "en" ? "nameEn" : "nameZhTw",
    );
    expect(host.querySelector('textarea[name="note"]')).not.toBeNull();
    for (const control of host.querySelectorAll("input,select,textarea")) {
      expect(control.className).toContain("input");
      expect(host.querySelector(`label[for="${control.id}"]`)).not.toBeNull();
    }
    host.innerHTML = renderToStaticMarkup(
      h(ClientDetailsForm, { client, clientTypes: [], locale, canEdit: false }),
    );
    expect(host.querySelector("dl")).not.toBeNull();
    expect(host.querySelector("input,select,textarea")).toBeNull();
    host.innerHTML = renderToStaticMarkup(
      h(TemplateSettings, { initial: printTemplate, locale, editable: true }),
    );
    expect(host.querySelector("input")?.getAttribute("value")).toBe(
      locale === "en" ? printTemplate.fields[0]!.labelEn : printTemplate.fields[0]!.labelZhTw,
    );
    host.innerHTML = renderToStaticMarkup(
      h(TemplateSettings, { initial: printTemplate, locale, editable: false }),
    );
    expect(host.querySelectorAll("dl")).toHaveLength(2);
    expect(host.querySelector("input,select,textarea")).toBeNull();
  },
);

import { JOB_FIELDS } from "@/modules/projects/domain/job-input";
import { jobsCopy } from "@/modules/localization/jobs";
import { quoteIssueCopy } from "@/modules/localization/quote-issue";
it.each(["en", "zh-TW"] as const)(
  "keeps optional dictionary labels bare and company pairs adjacent in %s",
  (locale) => {
    const jobLabels = jobsCopy(locale);
    // Every dictionary label available to the new-job optional-label path stays bare.
    for (const key of JOB_FIELDS) {
      if (!(key in jobLabels)) continue;
      expect(jobLabels[key as keyof typeof jobLabels]).not.toMatch(/選填|optional/i);
      const text = renderToStaticMarkup(
        h(Field, {
          id: key,
          label: jobLabels[key as keyof typeof jobLabels],
          locale,
          optional: true,
        }),
      );
      expect((text.match(/（選填）|\(optional\)/g) ?? []).length).toBe(1);
    }
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      h(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: true }),
    );
    const labels = [...host.querySelectorAll("label")].map((n) => n.firstChild!.textContent!);
    const copy = quoteIssueCopy(locale);
    for (const [zh, en] of [
      [copy.legalNameZhTw, copy.legalNameEn],
      [copy.addressZhTw, copy.addressEn],
      ["預設條款（繁體中文）", "預設條款（英文）"],
    ]) {
      if (locale === "en" && zh!.startsWith("預設")) continue;
      const first = locale === "zh-TW" ? zh : en,
        second = locale === "zh-TW" ? en : zh;
      const i = labels.findIndex((n) => n.startsWith(first!));
      expect(i).toBeGreaterThanOrEqual(0);
      expect(labels[i + 1]).toContain(second);
    }
    if (locale === "en")
      expect(labels.slice(-2)).toEqual([
        "Default terms (English) (optional)",
        "Default terms (Traditional Chinese) (optional)",
      ]);
    for (const label of labels)
      expect((label.match(/（選填）|\(optional\)/g) ?? []).length).toBeLessThanOrEqual(1);
    host.innerHTML = renderToStaticMarkup(
      h(FirmDetailsForm, { locale, details: emptyFirmDetails, canManage: false }),
    );
    expect(host.textContent).not.toMatch(/選填|optional/i);
    if (locale === "zh-TW") {
      expect(host.textContent).toContain("管理員");
      expect(host.textContent).not.toContain("擁有者");
    }
  },
);
