# Build contract — Part 2

Status: implemented and locally verified after owner answers 7665114409 and 7665260150; awaiting review and Product Director hosted acceptance.

1. Follow the confirmed screen-only date boundary, binary file-size rules and existing-controls-only toolbar scope.
2. Implement shared ListToolbar/native GET and dropdown enhancement, then
   FormGrid/Field optional markers and locale order, then read-only FactsList.
3. Apply Badge tones, localization formatters and EmptyState rules.
4. Apply the two owner additions: full-width stable tab rule and stacked mobile prices.
5. Update DESIGN_SYSTEM.md without contradictory rules; retain behavior,
   permission gates, keyboard/focus, contrast and no-JavaScript lists.
6. Add regression tests and bilingual HTTP sweep; run npm run check.
7. Capture every inventory route in zh-TW desktop/390px and English Home,
   orders, a record and quotes. Post verified/unverified Builder report.

Any page requiring redesign is left unchanged and explained in the report.
Hosted acceptance is waiting for the Product Director. Keep the PR draft.

## Fix round 1 — reviewer 7669788559

Only the five requested items: shared client Field controls; URL-authoritative history/empty filtering; one ListToolbar search field; bare optional dictionary labels; paired company fields and read-only labels/role wording. Regression coverage, 20 fresh client/toolbar screenshots and the full check are complete. Post the Builder report and stop. No paid evaluation or hosted work.
