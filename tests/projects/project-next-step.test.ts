import { expect, it } from "vitest";
import { projectNextStep } from "@/modules/projects/presentation";
import { decisionPresentation } from "@/modules/home-desk/presentation";
import type { HomeDecision } from "@/modules/home-desk/application/decision-sources";
const project = { businessKey: "JOB", name: "Job", stage: "QUOTE_REVIEW" as const, active: true };
it.each(["en", "zh-TW"] as const)(
  "shares Home next steps except the specified saved-draft and read-only labels (%s)",
  (locale) => {
    for (const kind of ["DRAFT_QUOTE", "AWAITING_CLIENT", "CONFIRM_REVIEW"] as const) {
      const item: HomeDecision = {
        key: "item",
        kind,
        project,
        canAccept: true,
        documentNumber: "Q-001",
        validUntil: "2026-12-02",
        comparisonRunId: "run",
        enrichmentRunId: "enrichment",
        proposalKey: "proposal",
      };
      expect(projectNextStep(item, locale)).toEqual(decisionPresentation(item, locale, []));
    }
    const saved = projectNextStep({ key: "draft", kind: "ISSUE_QUOTE", project }, locale);
    expect(saved?.sentence).toBe(locale === "en" ? "A quote draft is saved." : "報價草稿已儲存。");
    expect(saved?.label).toBe(locale === "en" ? "Open quote" : "開啟報價");
    expect(
      projectNextStep({ key: "sent", kind: "AWAITING_CLIENT", project, canAccept: false }, locale)
        ?.label,
    ).toBe(saved?.label);
    expect(projectNextStep(null, locale)).toBeNull();
  },
);
