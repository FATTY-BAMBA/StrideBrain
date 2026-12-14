# SB-117 verification

## Built

From merged main `7394873`, following issue #117 and owner Reviewer note 7686208128. Early draft PR #119 opened before implementation. No unresolved product decisions.

- Updated all eleven specified strings: 公司 / company, 選項清單 / Choice lists; existing company template wording still supplies jobs/orders and 專案/訂單.
- Clients first-run state says No clients yet / 還沒有客戶 with the specified description. Its existing destination uses New job wording; no create button without project:create. Filtered state stays unchanged.
- Routes, existing dictionary keys, identifiers, stored names, fixtures, permissions, calculations and schema remain unchanged. No layout or dependency changes.

## Verified locally (2026-12-14)

- Full `npm run check` passed in the existing local Node 24 / synthetic PostgreSQL Docker environment, with `VITEST_MAX_WORKERS=1` and unchanged thresholds: formatting, design tokens, lint, typechecking, **288 files / 2,526 tests**, production build, database-trip gate and all ten request-timing budgets.
- 21 new cases: 16 rendered-page/dictionary cases cover both languages and templates, first-run/search states and absence of create capability; five guard tests cover obsolete wording, case and word boundaries, while preserving URL identifiers.
- Existing HTTP sweep now rejects 事務所 and whole-word firm (case-insensitive) for every role/language already in that sweep. Sweep returned zero defects. All ten HTTP/browser tests passed, including desktop/phone, keyboard, native GET, company switching and access denial.
- Updated the two existing Switch company assertions without weakening them.
- Database trips: Home 29, Projects 17, closed 10, search 17, Job 39, Quote 33, People 12, Assistant 84, stage-change/render 31, quote-save/render 146. All timing, spans, log cardinality, model and after-work checks passed.
- `git diff --check` passed. Existing Prisma configuration lint warning remains (zero lint errors).
- Initial focused run caught adjacent DOM text nodes hiding a word boundary in the new guard. Corrected text-node separation; the final full check passed all guard tests.

## Not verified / waiting

- Hosted acceptance waits for the Product Director. No hosted deployment, migration, seed, settings change or Test site workflow was run.
- Reviewer note carries the Settings owner's edit-view visual check (paired name/address/terms at 1440px and 390px) into this review. Existing automated browser checks passed, but no new hosted/manual visual acceptance or screenshot set is claimed.
- Remote CI on the implementation push is pending at the Builder report.
- No paid evaluation was run; the assistant behavior did not change. The normal local offline evaluation tests ran within the full suite.

Keep PR #119 draft pending review and Product Director test-site acceptance.
