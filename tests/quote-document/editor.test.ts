// @vitest-environment jsdom
vi.mock("@/modules/quote-comparison/request", () => ({
  requestQuoteComparison: mock.comparison,
}));
vi.mock("@/modules/price-list/request", () => ({
  readQuotePrices: vi.fn().mockResolvedValue({ kind: "AVAILABLE", rows: [], hasMore: false }),
}));
vi.mock("@/app/[locale]/projects/actions", () => ({ updateProjectStageAction: vi.fn() }));
import { JobChatPanel } from "@/components/assistant/job-chat-panel";
import { JobChatStateProvider } from "@/components/assistant/job-chat-state";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { QuoteDocumentEditor } from "@/components/quote-document/quote-document-editor";
import { QuoteIssuePanel, type IssueView } from "@/components/quote-issue/quote-issue-panel";
import { printTemplate } from "@/modules/trade-templates/domain/template";
import { seededFirmLists } from "@/fixtures/firm-lists";
import { quoteDocumentTotals, quoteCategoryTotals } from "@/modules/finance/quote-totals";
import type { QuoteDraftView } from "@/modules/quote-draft/application/get-quote-draft";
import { quoteDocumentCopy } from "@/modules/localization/quote-document";
import { quoteDraftCopy } from "@/modules/localization/quote-draft";
import { claimFindingText } from "@/modules/economics/presentation/claim-findings";
import { quoteIssueCopy } from "@/modules/localization/quote-issue";
const mock = vi.hoisted(() => ({
  pathname: "/en/projects/J-TEST/quote",
  comparison: vi.fn().mockResolvedValue({ kind: "NOT_RUN" }),
  save: vi.fn(),
  issuePrepare: vi.fn(),
  prepare: vi.fn(),
  totals: vi.fn().mockResolvedValue(null),
  mutate: vi.fn().mockResolvedValue({ kind: "ACCEPTED" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => mock.pathname,
}));
vi.mock("@/app/[locale]/home-chat-actions", () => ({ askHomeAction: vi.fn() }));
vi.mock("@/app/[locale]/job-draft-actions", () => ({ draftJobFromHome: vi.fn() }));
vi.mock("@/app/[locale]/projects/[projectKey]/quote/actions", () => ({
  saveQuoteDraftAction: mock.save,
  prepareQuoteDraftAction: mock.prepare,
  previewQuoteTotalsAction: mock.totals,
  quoteDraftEvidenceAction: vi.fn(),
}));
vi.mock("@/app/[locale]/projects/[projectKey]/quote/issue-actions", () => ({
  prepareQuoteIssueAction: mock.issuePrepare,
  quoteIssueMutationAction: mock.mutate,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const host = document.createElement("div");
document.body.append(host);
let root = createRoot(host);
afterEach(async () => {
  await act(async () => root.unmount());
  host.replaceChildren();
  root = createRoot(host);
  vi.clearAllMocks();
});
function view(withLines = false): Extract<QuoteDraftView, { kind: "AVAILABLE" }> {
  const doc = quoteDocumentTotals({
    sections: [
      {
        id: "one",
        title: "拆除",
        categoryId: "DEMOLITION_CEILING",
        lines: withLines
          ? [
              {
                kind: "ITEM",
                description: "拆除工程",
                quantity: "1",
                unit: "式",
                unitPrice: "1000",
                remark: "",
              },
            ]
          : [],
      },
      { id: "two", title: "天花板", categoryId: "DEMOLITION_CEILING", lines: [] },
    ],
    discount: { label: "Discount", amount: "0" },
  });
  return {
    kind: "AVAILABLE",
    canReadAmounts: true,
    canDraft: true,
    job: {
      id: "job",
      organizationId: "org",
      businessKey: "J-TEST",
      name: "Synthetic job",
      stage: "QUOTE_REVIEW",
      area: "100",
      areaUnit: "m2",
      currency: "TWD",
      catalog: seededFirmLists,
      scopeCategoryIds: ["SELECTIVE_DEMOLITION", "PARTITIONS_CEILINGS"],
      commercialCategoryIds: ["DEMOLITION_CEILING"],
    },
    categoryTotals: quoteCategoryTotals(doc),
    saved: {
      id: "version",
      quoteId: "quote",
      versionNumber: 1,
      status: "DRAFT",
      currency: "TWD",
      document: doc,
      totals: doc,
      lines: [],
    },
  };
}
function button(text: string) {
  const found = [...host.querySelectorAll("button")].find((node) => node.textContent === text);
  expect(found).toBeDefined();
  return found!;
}
it.each(["en", "zh-TW"] as const)(
  "shows one combined reference and only inserts on explicit Use into an empty category (%s)",
  async (locale) => {
    const copy = quoteDraftCopy(locale),
      docCopy = quoteDocumentCopy(locale);
    mock.prepare.mockResolvedValue({
      kind: "PREPARED",
      token: "signed",
      preparation: {
        suggestions: [
          {
            categoryId: "DEMOLITION_CEILING",
            basis: {
              policyVersion: "QUOTE-DRAFT-1.0",
              calculatedAt: "2026-11-24T00:00:00Z",
              area: "100",
              areaUnit: "m2",
              scopeCategoryIds: ["SELECTIVE_DEMOLITION", "PARTITIONS_CEILINGS"],
              count: 3,
              requiredCount: 3,
              suggestedAmount: "300000.00",
              evidenceReferenceIds: [],
              conflictEvidenceIds: [],
            },
          },
        ],
      },
    });
    await act(async () =>
      root.render(createElement(QuoteDocumentEditor, { initial: view(), issue: null, locale })),
    );
    expect(host.querySelectorAll("#quote-document-save table")).toHaveLength(1);
    expect(host.querySelectorAll("#quote-document-save thead th")).toHaveLength(8);
    expect(host.querySelectorAll("#quote-document-save tbody[data-section]")).toHaveLength(2);
    expect(
      host.querySelector("#quote-document-save tbody tr td:nth-child(2)")?.textContent,
    ).toContain(docCopy.sectionSubtotal);
    await act(async () => button(copy.refresh).click());
    expect(host.querySelectorAll('textarea[aria-label^="' + docCopy.item + ' "]')).toHaveLength(0);
    expect(host.textContent).toContain(
      docCopy.combined.replace("{sections}", locale === "zh-TW" ? "拆除、天花板" : "拆除, 天花板"),
    );
    expect(
      [...host.querySelectorAll("button")].filter((node) => node.textContent === copy.use),
    ).toHaveLength(1);
    await act(async () => button(copy.use).click());
    expect(host.querySelectorAll('textarea[aria-label^="' + docCopy.item + ' "]')).toHaveLength(1);
    expect([...host.querySelectorAll("input")].some((input) => input.value === "300000.00")).toBe(
      true,
    );
    expect([...host.querySelectorAll("button")].some((node) => node.textContent === copy.use)).toBe(
      false,
    );
    expect(mock.save).not.toHaveBeenCalled();
    expect(host.textContent).toContain(docCopy.saveStateUnsaved);
  },
);
it("does not offer Use when any mapped section already has a line", async () => {
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  await act(async () => button(quoteDraftCopy("en").refresh).click());
  expect(host.textContent).toContain("NT$1,000");
  expect(
    [...host.querySelectorAll("button")].some(
      (node) => node.textContent === quoteDraftCopy("en").use,
    ),
  ).toBe(false);
});
it("shows Viewer descriptions without financial controls or totals", async () => {
  const initial = { ...view(), saved: null };
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, {
        initial: {
          ...initial,
          canReadAmounts: false,
          canDraft: false,
          categoryTotals: [],
          structure: {
            versionNumber: 1,
            status: "FINAL",
            sections: [
              {
                title: "Work",
                categoryId: null,
                lines: [{ kind: "ITEM", description: "Visible work", quantity: "1", unit: "式" }],
              },
            ],
          },
        },
        issue: null,
        locale: "en",
      }),
    ),
  );
  expect(host.textContent).toContain("Visible work");
  expect(host.textContent).not.toContain("NT$");
  expect(host.querySelectorAll("input")).toHaveLength(0);
});
it("requires acceptance confirmation with document, client and total; Cancel never writes", async () => {
  const locale = "en",
    copy = quoteIssueCopy(locale),
    doc = quoteDocumentCopy(locale);
  const issue: IssueView = {
    kind: "AVAILABLE",
    catalog: seededFirmLists,
    latestIssued: null,
    amounts: null,
    projectKey: "JOB",
    versionId: "version",
    status: "ISSUED",
    today: "2026-11-24",
    issued: {
      id: "version",
      status: "ISSUED",
      documentNumber: "Q-TEST",
      validUntil: "2026-12-24",
      acceptedOn: null,
      clientName: "Test client",
      currency: "TWD",
      totalAmount: "336000.00",
    },
    canIssue: false,
    canRevise: false,
    canAccept: true,
    canResolve: false,
    conflicts: [],
    findings: [],
    warnings: [],
    defaults: { language: "zh-TW", attention: "", validUntil: "2026-12-24", terms: "" },
    termsEn: "",
    termsZhTw: "",
  };
  await act(async () => root.render(createElement(QuoteIssuePanel, { view: issue, locale })));
  await act(async () => button(copy.accept).click());
  expect(host.textContent).toContain(
    "Record acceptance of Q-TEST for Test client, total NT$336,000?",
  );
  expect(mock.mutate).not.toHaveBeenCalled();
  await act(async () => button(doc.cancel).click());
  expect(mock.mutate).not.toHaveBeenCalled();
  await act(async () => button(copy.accept).click());
  await act(async () => button(doc.confirm).click());
  expect(mock.mutate).toHaveBeenCalledTimes(1);
  expect(mock.mutate).toHaveBeenCalledWith(
    "en",
    "accept",
    expect.objectContaining({ projectKey: "JOB", versionId: "version" }),
  );
});

it.each(["en", "zh-TW"] as const)(
  "saves twice without a comparison link in the success message (%s)",
  async (locale) => {
    const initial = view(true);
    mock.save.mockImplementation(async (_locale, raw) => ({
      result: {
        kind: "SAVED",
        versionId: raw.baseVersionId === "version" ? "version-2" : "version-3",
        versionNumber: 2,
        firstSave: false,
        totals: initial.saved!.totals,
      },
      view: {
        ...initial,
        saved: {
          ...initial.saved!,
          id: raw.baseVersionId === "version" ? "version-2" : "version-3",
        },
      },
    }));
    await act(async () =>
      root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale })),
    );
    for (const baseVersionId of ["version", "version-2"]) {
      await act(async () =>
        host
          .querySelector("#quote-document-save")!
          .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
      );
      const raw = mock.save.mock.calls.at(-1)![1];
      expect(raw.baseVersionId).toBe(baseVersionId);
      expect(Object.keys(raw).sort()).toEqual([
        "baseVersionId",
        "discount",
        "idempotencyKey",
        "preparationToken",
        "projectKey",
        "sections",
      ]);
    }
    expect(mock.prepare).not.toHaveBeenCalled();
    expect(host.textContent).toContain(quoteDraftCopy(locale).saved.replace("{version}", "2"));
    expect(host.textContent).not.toContain(quoteDraftCopy(locale).compare);
  },
);

it("shows a current comparison on opening without adding lines or saving", async () => {
  const preparation = {
    kind: "PREPARED" as const,
    token: "signed",
    preparation: {
      organizationId: "org",
      membershipId: "member",
      projectId: "job",
      baseVersionId: "version",
      comparisonRunId: "run",
      sourceFingerprint: "source",
      permissionFingerprint: "permission",
      calculatedAt: "2026-11-24T00:00:00Z",
      suggestions: [
        {
          categoryId: "DEMOLITION_CEILING",
          basis: {
            policyVersion: "QUOTE-DRAFT-1.0" as const,
            calculatedAt: "2026-11-24T00:00:00Z",
            area: "100",
            areaUnit: "m2",
            scopeCategoryIds: ["SELECTIVE_DEMOLITION", "PARTITIONS_CEILINGS"],
            count: 3,
            requiredCount: 3,
            suggestedAmount: "300000.00",
            evidenceReferenceIds: [],
            conflictEvidenceIds: [],
          },
        },
      ],
    },
  };
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, {
        initial: view(),
        issue: null,
        locale: "en",
        preparation,
      }),
    ),
  );
  expect(host.textContent).toContain("NT$300,000");
  expect(host.querySelectorAll("textarea")).toHaveLength(0);
  expect(
    [...host.querySelectorAll("button")].filter(
      (node) => node.textContent === quoteDraftCopy("en").use,
    ),
  ).toHaveLength(1);
  expect(mock.save).not.toHaveBeenCalled();
  expect(mock.prepare).not.toHaveBeenCalled();
});

it.each(["en", "zh-TW"] as const)(
  "gives the row menu and description distinct accessible names (%s)",
  async (locale) => {
    await act(async () =>
      root.render(createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale })),
    );
    const copy = quoteDocumentCopy(locale);
    expect(host.querySelector(`summary[aria-label="${copy.lineActions} 1.1"]`)).not.toBeNull();
    expect(host.querySelector(`textarea[aria-label="${copy.item} 1.1"]`)).not.toBeNull();
    expect(host.querySelectorAll(`[aria-label="${copy.item} 1.1"]`)).toHaveLength(1);
  },
);

function draftIssue(): IssueView {
  return {
    kind: "AVAILABLE",
    catalog: seededFirmLists,
    latestIssued: null,
    amounts: null,
    projectKey: "J-TEST",
    versionId: "version",
    status: "DRAFT",
    today: "2026-11-25",
    issued: null,
    canIssue: true,
    canRevise: false,
    canAccept: false,
    canResolve: false,
    conflicts: [],
    findings: [],
    warnings: [],
    defaults: { language: "zh-TW", attention: "", validUntil: "2026-12-25", terms: "" },
    termsEn: "",
    termsZhTw: "",
  };
}
it.each(["en", "zh-TW"] as const)(
  "uses document language for an untyped discount and keeps typed text (%s page)",
  async (locale) => {
    const initial = view(true);
    const doc = initial.saved!.document!;
    await act(async () =>
      root.render(
        createElement(QuoteDocumentEditor, {
          initial: {
            ...initial,
            saved: {
              ...initial.saved!,
              document: { ...doc, discount: { amount: "10", label: "" } },
            },
          },
          issue: draftIssue(),
          locale,
        }),
      ),
    );
    const input = host.querySelector('input[maxlength="40"]') as HTMLInputElement;
    const language = [...host.querySelectorAll("select")].find((select) =>
      [...select.options].some((option) => option.value === "en"),
    )!;
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("優惠折讓");
    expect(host.querySelector("[data-quote-totals]")?.textContent).toContain("優惠折讓");
    await act(async () => {
      language.value = "en";
      language.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(input.placeholder).toBe("Discount");
    expect(host.querySelector("[data-quote-totals]")?.textContent).toContain("Discount");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "Loyal client",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      language.value = "zh-TW";
      language.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(input.value).toBe("Loyal client");
  },
);
it("reviews item-only section subtotals and shows percentage fees in their rows and the totals block", async () => {
  const doc = quoteDocumentTotals({
    sections: [
      {
        title: "Work",
        categoryId: "CUSTOM_MILLWORK",
        lines: [
          {
            kind: "ITEM",
            description: "Cabinet",
            quantity: "1",
            unit: "lot",
            unitPrice: "1000",
            remark: "",
          },
          { kind: "PERCENTAGE", description: "Supervision", percentage: "8", remark: "" },
        ],
      },
      {
        title: "Design",
        categoryId: "CUSTOM_MILLWORK",
        lines: [{ kind: "PERCENTAGE", description: "Design fee", percentage: "5", remark: "" }],
      },
    ],
    discount: { label: "Discount", amount: "0" },
  });
  mock.issuePrepare.mockResolvedValue({
    kind: "PREPARED",
    token: "signed",
    preparation: {
      blockers: [],
      warnings: ["COMPARISON_OUT_OF_DATE"],
      missingFirmFields: [],
      snapshot: {
        schemaVersion: "QUOTE-DOCUMENT-2.0",
        language: "en",
        documentNumber: "J-TEST-Q1",
        clientName: "Synthetic client",
        clientDetails: { contactPerson: "Contact", address: "Client road", taxId: "12345678" },
        siteAddress: "Site road",
        issueDate: "2026-11-25",
        validUntil: "2026-12-25",
        currency: "TWD",
        lines: [],
        document: doc,
        totals: doc,
        terms: "",
      },
    },
  });
  await act(async () =>
    root.render(createElement(QuoteIssuePanel, { view: draftIssue(), locale: "en" })),
  );
  await act(async () => button(quoteIssueCopy("en").prepare).click());
  expect(host.textContent).toContain(quoteIssueCopy("en").COMPARISON_OUT_OF_DATE);
  expect(button(quoteIssueCopy("en").confirm).disabled).toBe(false);
  const bodies = host.querySelectorAll("table tbody");
  expect(bodies).toHaveLength(2);
  expect(bodies[0]?.querySelector("tr")?.textContent).toContain("NT$1,000");
  expect(bodies[1]?.querySelector("tr")?.textContent).toContain("NT$0");
  expect(host.textContent?.match(/NT\$80(?!\d)/g)).toHaveLength(2);
  expect(host.textContent?.match(/NT\$50(?!\d)/g)).toHaveLength(2);
  expect(host.textContent).toContain("Site road");
  expect(host.textContent).toContain("Client road");
});

it("resets the untyped discount default with the language selector when a saved version refreshes", async () => {
  const initial = view(true);
  const saved = {
    ...initial.saved!,
    document: { ...initial.saved!.document!, discount: { amount: "10", label: "" } },
  };
  const props = { initial: { ...initial, saved }, issue: draftIssue(), locale: "en" as const };
  await act(async () => root.render(createElement(QuoteDocumentEditor, props)));
  const language = [...host.querySelectorAll("select")].find((select) =>
    [...select.options].some((option) => option.value === "en"),
  )!;
  await act(async () => {
    language.value = "en";
    language.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(host.querySelector("[data-quote-totals]")?.textContent).toContain("Discount");
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, {
        ...props,
        issue: { ...props.issue, versionId: "new-version" },
      }),
    ),
  );
  const resetLanguage = [...host.querySelectorAll("select")].find((select) =>
    [...select.options].some((option) => option.value === "en"),
  )!;
  expect(resetLanguage.value).toBe("zh-TW");
  expect(host.querySelector("[data-quote-totals]")?.textContent).toContain("優惠折讓");
});

it("keeps save available while comparison loading or Run is pending, then retains editing after a failure", async () => {
  let resolveRead!: (value: unknown) => void, resolveRun!: (value: unknown) => void;
  mock.comparison.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveRead = resolve;
      }),
  );
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  expect(host.textContent).toContain("Loading comparison…");
  expect(button(quoteDraftCopy("en").save).disabled).toBe(false);
  await act(async () => resolveRead({ kind: "NOT_RUN" }));
  mock.comparison.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveRun = resolve;
      }),
  );
  await act(async () => button("Run comparison").click());
  expect(host.textContent).toContain("Running comparison…");
  expect(button(quoteDraftCopy("en").save).disabled).toBe(false);
  expect(host.querySelector<HTMLTextAreaElement>("textarea")!.disabled).toBe(false);
  expect(mock.comparison).toHaveBeenLastCalledWith("en", "J-TEST", "RUN");
  await act(async () => resolveRun({ kind: "UNAVAILABLE" }));
  expect(host.textContent).toContain(
    "Comparison is unavailable. You can keep working on the quote.",
  );
  expect(button(quoteDraftCopy("en").save).disabled).toBe(false);
  expect(mock.save).not.toHaveBeenCalled();
});

it.each(["en", "zh-TW"] as const)(
  "shows findings once in the comparison panel, retaining issue reminders (%s)",
  async (locale) => {
    const claim: IssueView["findings"][number] = {
      claimKey: "programme",
      titleEn: "Programme",
      titleZhTw: "工期",
      kind: "PROGRAMME_DIFFERENCE_UNQUANTIFIED",
      value: {},
      evidenceReferenceIds: [],
      warningCodes: [],
    };
    const sentence = claimFindingText(claim, locale, seededFirmLists.workCategories)!;
    mock.comparison.mockResolvedValueOnce({
      kind: "CURRENT",
      generatedAt: "2026-11-25",
      href: `/${locale}/projects/J-TEST/compare`,
      jobs: [],
      findings: [{ sentence, href: `/${locale}/projects/J-TEST/compare?evidenceClaim=programme` }],
    });
    await act(async () =>
      root.render(
        createElement(QuoteDocumentEditor, {
          initial: view(true),
          issue: { ...draftIssue(), findings: [claim] },
          locale,
        }),
      ),
    );
    expect(host.textContent?.split(sentence)).toHaveLength(2);
    expect(host.querySelector("#quote-issue")?.textContent).not.toContain(sentence);
    expect(host.textContent).not.toContain(quoteIssueCopy(locale).findings);
  },
);

it.each(["en", "zh-TW"] as const)(
  "shares the editor's dirty flag with the chat, clears after save and on leaving quote (%s)",
  async (locale) => {
    mock.pathname = `/${locale}/projects/J-TEST/quote`;
    const initial = view(true);
    const line = locale === "en" ? "Answers use the last saved draft." : "回答依據最後儲存的草稿。";
    const draw = (showEditor = true) =>
      createElement(JobChatStateProvider, null, [
        createElement(JobChatPanel, { key: "chat", locale, projectKey: "J-TEST" }),
        showEditor
          ? createElement(QuoteDocumentEditor, { key: "editor", initial, issue: null, locale })
          : createElement("p", { key: "other" }, "Other tab"),
      ]);
    await act(() => root.render(draw()));
    const toggle = host.querySelector<HTMLButtonElement>("button[aria-controls]")!;
    await act(() => toggle.click());
    expect(host.textContent).not.toContain(line);
    const form = host.querySelector<HTMLFormElement>('form:has(textarea[name="message"])')!;
    expect(form.querySelector('input[name="projectKey"]')?.getAttribute("value")).toBe("J-TEST");
    const edit = async () => {
      const field = host.querySelector<HTMLTextAreaElement>("#quote-document-save textarea")!;
      await act(() => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
          field,
          "Edited work",
        );
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    await edit();
    const notice = form.querySelector('[role="status"]');
    expect(notice?.textContent).toBe(line);
    expect(notice?.nextElementSibling).toBe(form.querySelector('textarea[name="message"]'));
    // Failed saves keep the existing dirty state and the notice.
    mock.save.mockResolvedValue({ result: { kind: "UNAVAILABLE" } });
    await act(() =>
      host
        .querySelector("#quote-document-save")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
    );
    expect(form.textContent).toContain(line);
    mock.save.mockImplementation(async (_locale, raw) => ({
      result: {
        kind: "SAVED",
        versionId: "version-2",
        versionNumber: 2,
        firstSave: false,
        totals: initial.saved!.totals,
      },
      view: {
        ...initial,
        saved: {
          ...initial.saved!,
          id: "version-2",
          document: { ...initial.saved!.document!, sections: raw.sections, discount: raw.discount },
        },
      },
    }));
    await act(() =>
      host
        .querySelector("#quote-document-save")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
    );
    expect(form.textContent).not.toContain(line);
    const raw = mock.save.mock.calls.at(-1)![1];
    expect(raw).not.toHaveProperty("dirty");
    expect(raw).not.toHaveProperty("quoteHasUnsavedChanges");
    // A fresh edit followed by leaving the editor clears the in-memory notice.
    await act(() => button(quoteDocumentCopy(locale).addItem).click());
    expect(form.textContent).toContain(line);
    mock.pathname = `/${locale}/projects/J-TEST/actions`;
    await act(() => root.render(draw(false)));
    await act(() => toggle.click());
    expect(form.textContent).not.toContain(line);
  },
);
it.each(["en", "zh-TW"] as const)("omits a zero discount in screen totals (%s)", async (locale) => {
  await act(async () =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: draftIssue(), locale }),
    ),
  );
  expect(host.querySelector("[data-quote-totals]")?.textContent).not.toContain("NT$-0");
  expect(
    [...host.querySelectorAll("[data-quote-totals] dt")].map((n) => n.textContent),
  ).not.toContain("Discount");
  expect(
    [...host.querySelectorAll("[data-quote-totals] dt")].map((n) => n.textContent),
  ).not.toContain("優惠折讓");
});

it("starts a print quote with the current item, without asking for a section title", async () => {
  const base = view();
  const initial = {
    ...base,
    saved: null,
    job: {
      ...base.job,
      item: "Updated synthetic item",
      catalog: { ...seededFirmLists, tradeTemplate: printTemplate },
    },
  };
  await act(async () =>
    root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
  );
  expect(
    [...host.querySelectorAll("input")].some((input) => input.value === "Updated synthetic item"),
  ).toBe(true);
});

async function inputValue(label: string, value: string) {
  const field = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[aria-label="${label}"]`,
  )!;
  expect(field).not.toBeNull();
  await act(() => {
    const proto =
      field instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
it.each(["en", "zh-TW"] as const)(
  "keeps last totals and marks only touched incomplete fields (%s)",
  async (locale) => {
    const initial = view(true),
      copy = quoteDocumentCopy(locale);
    await act(() =>
      root.render(createElement(QuoteDocumentEditor, { initial, issue: draftIssue(), locale })),
    );
    const before = host.querySelector("[data-quote-totals]")!.textContent;
    await act(() => button(copy.addItem).click());
    expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(host.querySelector("[data-quote-totals]")!.textContent).toBe(before);
    await inputValue(`${copy.item} 1.2`, "New item");
    expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(3);
    expect(host.querySelector("[data-quote-totals]")!.textContent).toContain(
      copy.incomplete.replace("{count}", "3"),
    );
    expect(
      host.querySelector(`[aria-label="${copy.price} 1.2"]`)?.getAttribute("aria-invalid"),
    ).toBe("true");
    expect(host.querySelector(`[aria-label="${copy.amount} 1.2"]`)?.textContent).toBe("—");
    expect(host.textContent).not.toContain(copy.invalid);
  },
);
it("starts one untouched empty item, focuses it, then marks required fields on Save", async () => {
  const initial = { ...view(), saved: null } as Extract<QuoteDraftView, { kind: "AVAILABLE" }>;
  await act(() =>
    root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
  );
  expect(host.querySelectorAll('textarea[aria-label="Item 1.1"]')).toHaveLength(1);
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Item 1.1");
  expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
  await act(() =>
    host
      .querySelector("#quote-document-save")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(4);
  expect(mock.save).not.toHaveBeenCalled();
});
it("duplicates below with a new id; held amounts never move into the new row", async () => {
  const initial = view(true);
  await act(() =>
    root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
  );
  const amount = host.querySelector('[aria-label="Amount 1.1"]')!.textContent;
  await act(() => button("Duplicate item").click());
  expect(host.querySelector('[aria-label="Amount 1.1"]')!.textContent).toBe(amount);
  expect(host.querySelector('[aria-label="Amount 1.2"]')!.textContent).toBe("—");
  const lines = host.querySelectorAll('textarea[aria-label^="Item"]');
  expect((lines[0] as HTMLTextAreaElement).value).toBe((lines[1] as HTMLTextAreaElement).value);
  const menus = host.querySelectorAll<HTMLDetailsElement>(
    'details:has(summary[aria-label^="Line actions"])',
  );
  await act(() =>
    [...menus[1]!.querySelectorAll("button")].find((b) => b.textContent === "Move up")!.click(),
  );
  expect(host.querySelector('[aria-label="Amount 1.1"]')!.textContent).toBe("—");
  expect(host.querySelector('[aria-label="Amount 1.2"]')!.textContent).toBe(amount);
});
it("keeps valid saved amounts when preview fails and retries without saving", async () => {
  vi.useFakeTimers();
  try {
    const initial = view(true);
    mock.totals.mockResolvedValue(null);
    await act(() =>
      root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
    );
    const before = host.querySelector('[aria-label="Amount 1.1"]')!.textContent;
    await inputValue("Unit price 1.1", "20");
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(host.textContent).toContain("Amounts could not be updated. Try again.");
    expect(host.querySelector('[aria-label="Amount 1.1"]')!.textContent).toBe(before);
    expect(host.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(button(quoteDraftCopy("en").save).disabled).toBe(false);
    const calls = mock.totals.mock.calls.length;
    await act(() => button("Retry").click());
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(mock.totals.mock.calls.length).toBe(calls + 1);
    expect(mock.save).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
it("renders read-only document cells as text without labels or input controls", async () => {
  const initial = { ...view(true), canDraft: false };
  await act(() =>
    root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
  );
  const form = host.querySelector("#quote-document-save")!;
  expect(form.querySelectorAll("input,textarea,select,summary")).toHaveLength(0);
  expect(form.textContent).not.toContain("Section title");
  expect(form.textContent).not.toContain("Pricing category");
  expect(host.textContent).toContain("Read-only");
});

it("makes Save primary while dirty, Prepare primary when saved, and keeps preview secondary", async () => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, {
        initial: view(true),
        issue: draftIssue(),
        locale: "en",
      }),
    ),
  );
  expect(host.querySelector('header button[form="quote-document-save"]')?.className).not.toContain(
    "primary",
  );
  expect(host.querySelector('header button[form="quote-document-prepare"]')?.className).toContain(
    "primary",
  );
  expect(host.querySelector('header button[form="quote-document-preview"]')?.className).toContain(
    "secondary",
  );
  await inputValue("Unit price 1.1", "20");
  expect(host.querySelector('header button[form="quote-document-save"]')?.className).toContain(
    "primary",
  );
  expect(
    host.querySelector('header button[form="quote-document-prepare"]')?.className,
  ).not.toContain("primary");
});
it("returns keyboard focus to a surviving control after removing a line", async () => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  await act(() => button("Duplicate item").click());
  const menu = host.querySelector<HTMLElement>('summary[aria-label="Line actions 1.1"]')!;
  menu.focus();
  await act(async () => {
    [...menu.parentElement!.querySelectorAll("button")]
      .find((node) => node.textContent === "Remove")!
      .click();
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(document.activeElement).not.toBe(document.body);
  expect(document.activeElement?.isConnected).toBe(true);
  expect(host.querySelectorAll('summary[aria-label^="Line actions"]')).toHaveLength(1);
});
it("keeps edits and reports a transport failure when Save fails", async () => {
  mock.save.mockRejectedValueOnce(new Error("offline"));
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  await inputValue("Unit price 1.1", "27");
  await act(() =>
    host
      .querySelector("#quote-document-save")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(host.textContent).toContain(quoteDraftCopy("en").UNAVAILABLE);
  expect((host.querySelector('[aria-label="Unit price 1.1"]') as HTMLInputElement).value).toBe(
    "27",
  );
});

it("hides history for blank items, keeps an accessible actions heading, and omits empty read-only remarks", async () => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, {
        initial: { ...view(), saved: null },
        issue: null,
        locale: "en",
      }),
    ),
  );
  expect(host.querySelector('[aria-label="Price history · Item 1.1"]')).toBeNull();
  expect(host.querySelector("th:last-child span")?.className).toContain("srOnly");
  expect(host.querySelector('summary[aria-label="More 1"]')?.textContent).toBe("More");
  await inputValue("Item 1.1", "Named item");
  expect(host.querySelector('[aria-label="Price history · Item 1.1"]')).not.toBeNull();
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, {
        key: "readonly",
        initial: { ...view(true), canDraft: false },
        issue: null,
        locale: "en",
      }),
    ),
  );
  expect(host.querySelector('[data-field="remark"]')?.hasAttribute("data-label")).toBe(false);
});

it("returns to saved state after removing an unused discount and equivalent decimal edits", async () => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, {
        initial: view(true),
        issue: draftIssue(),
        locale: "en",
      }),
    ),
  );
  await act(() => button("+ Apply discount").click());
  await act(() => button("Remove discount").click());
  expect(host.querySelector("h1")?.textContent).toContain("Saved · version 1");
  await inputValue(`${quoteDocumentCopy("en").quantity} 1.1`, "1");
  expect(host.querySelector("h1")?.textContent).toContain("Saved · version 1");
  expect(host.querySelector('header button[form="quote-document-prepare"]')?.className).toContain(
    "primary",
  );
});
it.each([
  quoteDocumentCopy("en").addItem,
  quoteDocumentCopy("en").addFee,
  quoteDocumentCopy("en").addNote,
])("focuses the first field after %s", async (name) => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  await act(() => button(name).click());
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Item 1.2");
});
function savedResponse(initial: ReturnType<typeof view>) {
  mock.save.mockImplementation(async (_locale, raw) => ({
    result: {
      kind: "SAVED",
      versionId: "version-2",
      versionNumber: 2,
      firstSave: false,
      totals: initial.saved!.totals,
    },
    view: {
      ...initial,
      saved: {
        ...initial.saved!,
        id: "version-2",
        versionNumber: 2,
        document: { ...initial.saved!.document!, sections: raw.sections, discount: raw.discount },
      },
    },
  }));
}
it.each(["en", "zh-TW"] as const)(
  "restores Prepare primary after review, edit, Save and the new version (%s)",
  async (locale) => {
    const initial = view(true),
      doc = initial.saved!.document!;
    mock.issuePrepare.mockResolvedValue({
      kind: "PREPARED",
      token: "signed",
      preparation: {
        blockers: [],
        warnings: [],
        missingFirmFields: [],
        snapshot: {
          schemaVersion: "QUOTE-DOCUMENT-2.0",
          language: locale,
          documentNumber: "J-TEST-Q1",
          clientName: "Synthetic",
          issueDate: "2026-12-11",
          validUntil: "2027-01-11",
          currency: "TWD",
          lines: [],
          document: doc,
          totals: doc,
          terms: "",
        },
      },
    });
    const props = { initial, issue: draftIssue(), locale };
    await act(() => root.render(createElement(QuoteDocumentEditor, props)));
    await act(() => button(quoteIssueCopy(locale).prepare).click());
    expect(button(quoteIssueCopy(locale).confirm).className).toContain("primary");
    await inputValue(`${quoteDocumentCopy(locale).price} 1.1`, "20");
    savedResponse(initial);
    await act(() => button(quoteDraftCopy(locale).save).click());
    await act(() =>
      root.render(
        createElement(QuoteDocumentEditor, {
          ...props,
          issue: { ...props.issue, versionId: "version-2" },
        }),
      ),
    );
    expect(host.textContent).not.toContain(quoteIssueCopy(locale).confirm);
    expect(host.querySelector('header button[form="quote-document-prepare"]')?.className).toContain(
      "primary",
    );
    expect(host.querySelectorAll('header button[class*="primary"]')).toHaveLength(1);
  },
);
it("clears the prior save notice on edit and keeps leave results local to the dialog", async () => {
  const initial = view(true);
  await act(() =>
    root.render(createElement(QuoteDocumentEditor, { initial, issue: draftIssue(), locale: "en" })),
  );
  savedResponse(initial);
  await inputValue("Unit price 1.1", "20");
  await act(() => button(quoteDraftCopy("en").save).click());
  const saved = quoteDraftCopy("en").saved.replace("{version}", "2");
  expect(host.textContent).toContain(saved);
  await inputValue("Unit price 1.1", "21");
  expect(host.textContent).not.toContain(saved);
  const link = document.createElement("a");
  link.href = "/en/projects";
  document.body.append(link);
  try {
    await act(() => link.click());
    const dialog = host.querySelector("dialog")!;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).not.toContain(saved);
    const actions = dialog.querySelector('div[class*="actions"]')!;
    expect(actions.className).toContain("leaveActions");
    expect(actions.querySelectorAll("button")).toHaveLength(3);
    mock.save.mockResolvedValue({ result: { kind: "UNAVAILABLE" } });
    await act(() => actions.querySelector<HTMLButtonElement>("button")!.click());
    expect(dialog.textContent).toContain(quoteDraftCopy("en").UNAVAILABLE);
    await act(() =>
      [...dialog.querySelectorAll("button")]
        .find((b) => b.textContent === quoteDocumentCopy("en").cancel)!
        .click(),
    );
    await act(() => link.click());
    expect(host.querySelector("dialog")!.textContent).not.toContain(
      quoteDraftCopy("en").UNAVAILABLE,
    );
  } finally {
    link.remove();
  }
});
it("focuses discount amount on Apply and returns focus to Apply on Remove", async () => {
  await act(() =>
    root.render(
      createElement(QuoteDocumentEditor, { initial: view(true), issue: null, locale: "en" }),
    ),
  );
  await act(() => button("+ Apply discount").click());
  expect(document.activeElement).toBe(host.querySelector('input[form="quote-document-save"]'));
  await act(() => button("Remove discount").click());
  expect(document.activeElement).toBe(button("+ Apply discount"));
});
it.each(["header", "bottomBar"])(
  "restores focus to the %s Save control after pending disables it",
  async (location) => {
    const initial = view(true);
    await act(() =>
      root.render(
        createElement(QuoteDocumentEditor, { initial, issue: draftIssue(), locale: "en" }),
      ),
    );
    await inputValue("Unit price 1.1", "20");
    const selector = location === "header" ? "header" : '[class*="bottomBar"]';
    const control = host.querySelector<HTMLButtonElement>(
      `${selector} button[form="quote-document-save"]`,
    )!;
    let finish!: () => void;
    mock.save.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ result: { kind: "UNAVAILABLE" } });
        }),
    );
    control.focus();
    await act(() => control.click());
    expect(control.disabled).toBe(true);
    control.blur(); // Chromium blurs a focused button when it becomes disabled.
    await act(() => finish());
    expect(control.disabled).toBe(false);
    expect(document.activeElement).toBe(control);
  },
);

it.each(["header", "bottomBar"])(
  "restores the %s Save control after a successful version refresh",
  async (location) => {
    const initial = view(true),
      props = { initial, issue: draftIssue(), locale: "en" as const };
    await act(() => root.render(createElement(QuoteDocumentEditor, props)));
    await inputValue("Unit price 1.1", "20");
    savedResponse(initial);
    const respond = mock.save.getMockImplementation()!;
    let finish!: () => Promise<void>;
    mock.save.mockImplementation(
      (...args) =>
        new Promise((resolve) => {
          finish = async () => resolve(await respond(...args));
        }),
    );
    const selector = location === "header" ? "header" : '[class*="bottomBar"]';
    const control = host.querySelector<HTMLButtonElement>(
      `${selector} button[form="quote-document-save"]`,
    )!;
    control.focus();
    await act(() => control.click());
    expect(control.disabled).toBe(true);
    control.blur();
    await act(() => finish());
    await act(() =>
      root.render(
        createElement(QuoteDocumentEditor, {
          ...props,
          issue: { ...props.issue, versionId: "version-2" },
        }),
      ),
    );
    expect(control.disabled).toBe(false);
    expect(document.activeElement).toBe(control);
  },
);
it("debounces a typing burst once, drains its preview before Save, and never previews the saved response", async () => {
  vi.useFakeTimers();
  try {
    const initial = view(true);
    let finish!: (value: null) => void;
    mock.totals.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    mock.save.mockImplementation(async (_locale, raw) => ({
      result: {
        kind: "SAVED",
        versionId: "v2",
        versionNumber: 2,
        firstSave: false,
        totals: initial.saved!.totals,
      },
      view: {
        ...initial,
        saved: {
          ...initial.saved!,
          id: "v2",
          versionNumber: 2,
          document: { ...initial.saved!.document!, sections: raw.sections, discount: raw.discount },
        },
      },
    }));
    await act(() =>
      root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
    );
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(mock.totals).not.toHaveBeenCalled();
    await inputValue("Unit price 1.1", "2");
    await act(() => vi.advanceTimersByTimeAsync(100));
    await inputValue("Unit price 1.1", "20");
    await act(() => vi.advanceTimersByTimeAsync(100));
    await inputValue("Unit price 1.1", "200");
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(mock.totals).toHaveBeenCalledTimes(1);
    act(() => {
      host
        .querySelector("#quote-document-save")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mock.save).not.toHaveBeenCalled();
    await act(async () => finish(null));
    expect(mock.save).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(mock.totals).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("does not schedule a second totals preview from a successful Save response", async () => {
  vi.useFakeTimers();
  try {
    const initial = view(true);
    mock.totals.mockResolvedValue(null);
    mock.save.mockImplementation(async (_locale, raw) => ({
      result: {
        kind: "SAVED",
        versionId: "v2",
        versionNumber: 2,
        firstSave: false,
        totals: initial.saved!.totals,
      },
      view: {
        ...initial,
        saved: {
          ...initial.saved!,
          id: "v2",
          versionNumber: 2,
          document: { ...initial.saved!.document!, sections: raw.sections, discount: raw.discount },
        },
      },
    }));
    await act(() =>
      root.render(createElement(QuoteDocumentEditor, { initial, issue: null, locale: "en" })),
    );
    await act(() => vi.advanceTimersByTimeAsync(350));
    mock.totals.mockClear();
    await inputValue("Unit price 1.1", "200");
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(mock.totals).toHaveBeenCalledTimes(1);
    await act(() => {
      host
        .querySelector("#quote-document-save")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(mock.totals).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
it.each(["en", "zh-TW"] as const)(
  "only shows issue comparison warnings for a comparison template (%s)",
  async (locale) => {
    const initial = view(true),
      doc = initial.saved!.document!;
    mock.issuePrepare.mockResolvedValue({
      kind: "PREPARED",
      token: "signed",
      preparation: {
        blockers: [],
        warnings: ["COMPARISON_OUT_OF_DATE"],
        missingFirmFields: [],
        snapshot: {
          schemaVersion: "QUOTE-DOCUMENT-2.0",
          language: locale,
          documentNumber: "J-TEST-Q1",
          clientName: "Synthetic",
          issueDate: "2026-12-11",
          validUntil: "2027-01-11",
          currency: "TWD",
          lines: [],
          document: doc,
          totals: doc,
          terms: "",
        },
      },
    });
    for (const print of [false, true]) {
      await act(() =>
        root.render(
          createElement(QuoteIssuePanel, {
            key: String(print),
            view: {
              ...draftIssue(),
              catalog: { ...seededFirmLists, ...(print ? { tradeTemplate: printTemplate } : {}) },
            },
            locale,
          }),
        ),
      );
      await act(() => button(quoteIssueCopy(locale).prepare).click());
      expect(host.textContent!.includes(quoteIssueCopy(locale).COMPARISON_OUT_OF_DATE)).toBe(
        !print,
      );
      expect(
        [...host.querySelectorAll("a")].some(
          (a) => a.textContent === quoteIssueCopy(locale).comparison,
        ),
      ).toBe(!print);
      if (locale === "zh-TW") expect(host.textContent).toContain("含稅總計");
    }
  },
);
