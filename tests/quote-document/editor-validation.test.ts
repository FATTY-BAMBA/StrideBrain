import { expect, it } from "vitest";
import { editorValidation, emptyItem } from "@/components/quote-document/editor-validation";
import type { QuoteDocumentLine } from "@/modules/quote-draft/domain/document-input";
const document = (line: QuoteDocumentLine) => ({
  sections: [{ title: "", categoryId: null, lines: [line] }],
  discount: { label: "", amount: "0" },
});
it("ignores untouched required fields until save; optional title never counts", () => {
  expect(editorValidation(document(emptyItem())).incomplete).toBe(0);
  expect(editorValidation(document(emptyItem()), true).incomplete).toBe(4);
  expect(editorValidation(document({ ...emptyItem(), description: "A" })).incomplete).toBe(3);
});
it("finds multiple malformed fields through the unchanged validator", () => {
  const result = editorValidation(
    document({
      ...emptyItem(),
      description: "A",
      unit: "unit",
      quantity: "-2",
      unitPrice: "1.234",
    }),
  );
  expect([...result.fields]).toEqual(["0.0.quantity", "0.0.unitPrice"]);
  expect(result.incomplete).toBe(0);
  expect(result.malformed).toBe(true);
});
it("requires description on notes and percentage fees; zero remains a valid value", () => {
  expect(editorValidation(document({ kind: "NOTE", description: "" }), true).incomplete).toBe(1);
  expect(
    editorValidation(
      document({ kind: "PERCENTAGE", description: "Fee", percentage: "", remark: "" }),
    ).incomplete,
  ).toBe(1);
  expect(
    editorValidation(
      document({ ...emptyItem(), description: "A", unit: "unit", quantity: "0", unitPrice: "0" }),
    ).valid,
  ).toBe(true);
});
