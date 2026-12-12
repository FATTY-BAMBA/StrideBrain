# Build contract — Part 1

Status: Part 1 locally verified; draft review and Product Director hosted acceptance pending.

## Delivery

1. Apply confirmed owner answer 7653643983: identity-width 480px, centred; workspace form-width 720px; preview unchanged.
2. Implement issue sections 1–7 in shared components and tokens, applying the
   owner-confirmed one-left-edge rule. Update the size-token gate without weakening it.
3. Update affected DESIGN_SYSTEM.md rules in the same PR; do not document Part 2
   as implemented. Preserve existing content, behavior and authorization.
4. Add regressions and keep the bilingual HTTP sweep green. Run npm run check.
5. Capture every page-inventory route in zh-TW at desktop and 390px; English Home,
   orders, an order and quotes; add the specified 1920px alignment evidence.
6. Post a Builder report with verified/unverified work and any pages that cannot
   receive the shared rules without redesign. Stop with the PR in draft.

Part 2 is held until this PR merges. #114, #103 and the previously held issues
are not part of this branch. Hosted acceptance belongs to the Product Director.

## Fix round 1 — owner comment 7656168211

- Shared authorized record header in layout, identical on every tab; one record-name h1, stage/data warning, number and client, Ask alone, then tabs. Tab titles/actions stay in the body as h2 rows. Preserve quote-editor behavior.
- Preserve Overview warning semantics with one scoped metadata projection, no amounts. Raise only measured affected database-trip budgets by the exact added amount allowed in the review.
- Shared 12px heading-to-block / 32px block-to-heading rhythm; full-width Overview sheets with 720px upload forms.
- One order filter sheet; secondary draft preview; single parent context link; price-source record-link styling.
- Regressions include print/design tab coordinates at 1440/390, warning parity and denials, fresh local screenshots and full check. No hosted work or paid evaluation.
