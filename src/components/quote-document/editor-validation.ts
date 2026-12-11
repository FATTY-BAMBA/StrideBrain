import {
  validateQuoteDocument,
  type QuoteDocumentDraft,
  type QuoteDocumentLine,
} from "@/modules/quote-draft/domain/document-input";

const wrap = (line: QuoteDocumentLine) => ({
  sections: [{ title: "", categoryId: null, lines: [line] }],
  discount: { label: "", amount: "0" },
});
const validLine = (kind: QuoteDocumentLine["kind"]): QuoteDocumentLine =>
  kind === "ITEM"
    ? { kind, description: "Item", quantity: "1", unit: "unit", unitPrice: "0", remark: "" }
    : kind === "PERCENTAGE"
      ? { kind, description: "Fee", percentage: "1", remark: "" }
      : { kind, description: "Note" };

/** Presentation diagnostics only. The unchanged domain validator owns every rule. */
export function editorValidation(document: QuoteDocumentDraft, attemptedSave = false) {
  const fields = new Set<string>();
  let incomplete = 0;
  let malformed = false;
  document.sections.forEach((section, si) => {
    section.lines.forEach((line, li) => {
      const safe = validLine(line.kind);
      const entries = Object.entries(line).filter(([key]) => key !== "id" && key !== "kind");
      const untouched = entries.every(([, value]) => !String(value).trim());
      if (untouched && !attemptedSave) return;
      const required = new Set([
        "description",
        ...(line.kind === "ITEM" ? ["unit", "quantity", "unitPrice"] : []),
        ...(line.kind === "PERCENTAGE" ? ["percentage"] : []),
      ]);
      for (const [field, value] of entries) {
        // Probe one field against a known-valid line, so multiple errors cannot mask each other.
        if (!validateQuoteDocument(wrap({ ...safe, [field]: value } as QuoteDocumentLine))) {
          fields.add(`${si}.${li}.${field}`);
          if (required.has(field) && !String(value).trim()) incomplete++;
          else malformed = true;
        }
      }
    });
    for (const field of ["title", "categoryId"] as const) {
      if (
        !validateQuoteDocument({
          sections: [{ title: "", categoryId: null, lines: [], [field]: section[field] }],
          discount: { label: "", amount: "0" },
        })
      ) {
        fields.add(`section.${si}.${field}`);
        malformed = true;
      }
    }
  });
  for (const field of ["label", "amount"] as const) {
    if (
      !validateQuoteDocument({
        sections: [{ title: "", categoryId: null, lines: [] }],
        discount: { label: "", amount: "0", [field]: document.discount[field] },
      })
    ) {
      fields.add(`discount.${field}`);
      malformed = true;
    }
  }
  return { fields, incomplete, malformed, valid: validateQuoteDocument(document) !== null };
}

/** IDs are presentation identity only; legacy rows acquire IDs once, before editing. */
export function identifyDocument(document: QuoteDocumentDraft): QuoteDocumentDraft {
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      id: section.id ?? crypto.randomUUID(),
      lines: section.lines.map((line) => ({ ...line, id: line.id ?? crypto.randomUUID() })),
    })),
  };
}
export function emptyItem(): Extract<QuoteDocumentLine, { kind: "ITEM" }> {
  return {
    id: crypto.randomUUID(),
    kind: "ITEM",
    description: "",
    quantity: "",
    unit: "",
    unitPrice: "",
    remark: "",
  };
}

/** Compare domain-normalized content, not decimal spelling or an unused discount label. */
export function documentIdentity(document: QuoteDocumentDraft): string {
  const value = validateQuoteDocument(document);
  if (!value) return JSON.stringify(document);
  return JSON.stringify({
    ...value,
    discount: {
      ...value.discount,
      label: /^0(?:\.0+)?$/.test(value.discount.amount) ? "" : value.discount.label,
    },
  });
}
