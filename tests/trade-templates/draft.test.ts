import { describe, it, expect } from "vitest";
import { printTemplate, editTemplate } from "@/modules/trade-templates/domain/template";
import { seededFirmLists } from "@/fixtures/firm-lists";
import { supportJobDraft, jobDraftSchema } from "@/modules/assistant/domain/job-draft";
import { redactSource } from "@/modules/assistant/domain/redaction";
import { AnswerFactRegistry } from "@/modules/assistant/domain/fact-answers";
const catalog = {
  ...seededFirmLists,
  tradeTemplate: printTemplate,
  workCategories: [],
  jobTypes: [],
};
const pair = (value: string) => ({ value, quote: value });
describe("print message draft and display facts", () => {
  it("extracts only quoted template values without requiring design context", () => {
    const draft = supportJobDraft(
      "Cards 500 delivery 2027-01-10 gloss",
      {
        name: null,
        clientName: null,
        clientType: null,
        templateValues: {
          item: pair("Cards"),
          quantity: pair("500"),
          deliveryDate: pair("2027-01-10"),
          paper: pair("gloss"),
        },
      },
      catalog,
    );
    expect(draft?.templateValues).toEqual({
      item: "Cards",
      quantity: "500",
      deliveryDate: "2027-01-10",
      paper: "gloss",
    });
    expect(draft?.area).toBeUndefined();
    expect(draft?.scopeCategoryIds).toEqual([]);
    expect(
      supportJobDraft(
        "Cards 500",
        {
          name: null,
          clientName: null,
          clientType: null,
          templateValues: { item: pair("Cards"), quantity: pair("600") },
        },
        catalog,
      )?.templateValues,
    ).toEqual({ item: "Cards" });
  });
  it("does not request or accept a hidden field in model output", () => {
    const hidden = editTemplate(printTemplate, {
      ...printTemplate,
      fields: printTemplate.fields.map((f) => (f.key === "paper" ? { ...f, hidden: true } : f)),
    })!;
    const fields = hidden.fields.filter((f) => !f.hidden);
    expect(
      JSON.stringify(jobDraftSchema({ subtype: [], scopeCategoryIds: [], clientType: [] }, fields)),
    ).not.toContain('"paper"');
    expect(
      supportJobDraft(
        "Cards gloss",
        {
          name: null,
          clientName: null,
          clientType: null,
          templateValues: { item: pair("Cards"), paper: pair("gloss") },
        },
        { ...catalog, tradeTemplate: hidden },
      ),
    ).toBeNull();
  });
  it.each(["deliveryMethod", "notes", "paymentStatus", "invoiceStatus"])(
    "refuses assistant-private %s in draft output",
    (key) => {
      expect(
        supportJobDraft(
          "Cards private",
          {
            name: null,
            clientName: null,
            clientType: null,
            templateValues: { item: pair("Cards"), [key]: pair("private") },
          },
          catalog,
        ),
      ).toBeNull();
    },
  );
  it("server labels reach the fact registry and free text is still redacted", () => {
    const source = redactSource(
      {
        sourceId: "print",
        label: "Cards",
        href: "/zh-TW/projects/J",
        projectKeys: ["J"],
        facts: {
          template_paper: "paper A123456789",
          template_item: "Cards alice@example.invalid",
          template_quantity: "12500000",
        },
        typedFactPaths: ["template_quantity"],
        display: {
          kind: "JOB",
          title: "Cards",
          fieldLabels: { template_paper: "材質", template_quantity: "數量" },
        },
      },
      ["J"],
    );
    expect(source.facts.template_item).toBe("Cards [removed]");
    expect(source.facts.template_paper).toContain("[removed]");
    expect(source.facts.template_quantity).toBe("12500000");
    const registry = new AnswerFactRegistry("zh-TW");
    registry.register([source]);
    expect(JSON.stringify(registry.modelSources([source]))).toContain("材質");
    expect(JSON.stringify(registry.modelSources([source]))).not.toContain("A123456789");
    expect(JSON.stringify(registry.modelSources([source]))).not.toContain("alice@example.invalid");
  });
});
