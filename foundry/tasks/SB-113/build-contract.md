# Build contract — Part 1

Status: early draft; application implementation has not started.

## Delivery

1. Resolve the standalone identity-sheet question in the PR thread.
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
