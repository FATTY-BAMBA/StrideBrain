import { describe, it, expect } from "vitest";
import {
  printTemplate,
  assistantFields,
  editTemplate,
  validateTemplateValues,
  visibleTemplateValues,
  finishedTemplate,
} from "@/modules/trade-templates/domain/template";
describe("trade template rules", () => {
  it("needs only the three print fields", () =>
    expect(
      validateTemplateValues(printTemplate, {
        item: "Cards",
        quantity: "500",
        deliveryDate: "2027-01-10",
      }).errors,
    ).toEqual({}));
  it("hides without erasing; unhiding restores the saved value", () => {
    const hidden = editTemplate(printTemplate, {
      ...printTemplate,
      fields: printTemplate.fields.map((f) =>
        f.key === "deliveryDate" ? { ...f, hidden: true } : f,
      ),
    })!;
    expect(validateTemplateValues(hidden, { item: "Cards", quantity: "500" }).errors).toEqual({});
    expect(hidden.fields.find((f) => f.key === "deliveryDate")?.required).toBe(true);
    const restored = editTemplate(hidden, {
      ...hidden,
      fields: hidden.fields.map((f) => (f.key === "deliveryDate" ? { ...f, hidden: false } : f)),
    })!;
    expect(
      validateTemplateValues(restored, { item: "Cards", quantity: "500" }).errors,
    ).toHaveProperty("deliveryDate");
    const saved = validateTemplateValues(
      hidden,
      { item: "Cards", quantity: "500" },
      { deliveryDate: "2027-01-10" },
    ).values;
    expect(visibleTemplateValues(hidden, saved, "en").some((f) => f.key === "deliveryDate")).toBe(
      false,
    );
    expect(
      visibleTemplateValues(printTemplate, saved, "en").find((f) => f.key === "deliveryDate")
        ?.value,
    ).toBe("2027-01-10");
  });
  it.each([{ hidden: true }, { required: false }])("locks the item field %j", (change) =>
    expect(
      editTemplate(printTemplate, {
        ...printTemplate,
        fields: printTemplate.fields.map((f) => (f.key === "item" ? { ...f, ...change } : f)),
      }),
    ).toBeNull(),
  );
  it("does not let Settings enable assistant disclosure, including old finished snapshots", () => {
    const edited = editTemplate(printTemplate, {
      ...printTemplate,
      fields: printTemplate.fields.map((f) => ({ ...f, assistant: true })),
    })!;
    expect(assistantFields(edited).map((f) => f.key)).not.toContain("notes");
    expect(assistantFields(edited).map((f) => f.key)).not.toContain("deliveryMethod");
    const old = JSON.parse(JSON.stringify(printTemplate));
    for (const field of old.fields) delete field.assistant;
    expect(assistantFields(old).map((f) => f.key)).toEqual(
      assistantFields(printTemplate).map((f) => f.key),
    );
    expect(
      visibleTemplateValues(printTemplate, { notes: "memo", deliveryMethod: "address" }, "en"),
    ).toHaveLength(2);
  });
  it("freezes finished presentation", () => {
    const renamed = { ...printTemplate, jobNameEn: "Changed" };
    expect(finishedTemplate(renamed, printTemplate, "CLOSED", "COMPLETE")).toEqual(printTemplate);
    expect(finishedTemplate(renamed, printTemplate, "ACTIVE", "DISCOVERY")).toEqual(renamed);
  });
});
