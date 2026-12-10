# Verification

## Initial build — 11 December 2026

Built on main `4f88bdb` in draft PR #111. Verified GitHub metadata: the issue and
clarification comments 7602186313, 7602272526, 7602272945 and 7602579876 were written
by repository owner FATTY-BAMBA. All four are incorporated. This is the initial
build, not a fix round. Issue #107 remains on hold.

### Changed

- Visible, growing editor fields; stable-ID retained server totals and field-specific
  incomplete/invalid states using the existing pure domain validator. A failed preview
  offers Retry; a failed Save keeps the person's entries.
- Responsive document and summary, one empty focused first item, row/section menus,
  duplication with new IDs, collapsed discount/rules and existing limits.
- Unsaved/saved/read-only badges, Save/Prepare priority, closed issue settings,
  read-only document cells and matching issued PDF/Revise controls. When an older
  issued quote has a newer draft, the draft action is primary and acceptance secondary.
- Explicit Save and leave / Leave without saving / Cancel navigation protection;
  native reload/close protection. No automatic saving.
- Template-aware Quotes copy and true-empty guidance; updated design-system rules.

### Verified locally

- Final `npm run check`: **passed, exit 0**, Node 24.18.1. Formatting, design tokens,
  lint, TypeScript, **2,413 tests in 280 files**, production build, exact database-trip
  budgets and request-timing checks all passed in one clean run.
- Focused final regression run: **67/67 tests**, six files, including editor validation,
  retained totals, stable identity after duplication/reordering, removal focus, failed
  saves, read-only controls, issue action priority and shared PageHeader compatibility.
- Separate real-browser evidence run: **3/3 tests**, Chromium with an isolated local
  PostgreSQL database, real Next.js server/actions, synthetic data and AI disabled.
- Print and Horizon, English and zh-TW: new quote, incomplete line, saved draft,
  Prepare/review/issue and read-only quote. Captured **33 screenshots**: 32 combinations
  of two firms, two languages, desktop 1440px / phone 390px and four states, plus Viewer.
  Every measured document viewport has no horizontal overflow; no browser page errors.
- New item autofocus; menu Escape/focus return; in-app Cancel, Save and leave, and Leave
  without saving; native reload and Back cancellation; revising an issued quote and
  checking primary/secondary action priority. Leaving without saving creates no version.
- Save/reload retains the amount entered. Horizon issued documents show NT$4,000,000
  line amount and NT$4,200,000 total at 390px without truncation. Viewer receives no amounts.
- Actual local preview response including the 300ms debounce: print en 451ms, print
  zh-TW 448ms, Horizon en 431ms, Horizon zh-TW 398ms. These are local measurements,
  not hosted latency guarantees. Raw observations are in `screenshots/inspection.json`.
- No changes to finance, quote-draft or quote-issue domain/application/repository code,
  PDF renderer, Prisma schema, migrations, synthetic seed files or dependencies.

The first full test run caught a trailing space introduced in shared page headings
without a badge. The conditional badge separator fixes it; the existing assertions
were preserved. React test timing emits some non-failing act warnings; the real-browser
run has no page errors. The database-trip browser harness also needed to open the
new discount disclosure and find the relocated totals block. Those interactions are
updated without changing budgets or save assertions. Its rerun passed every exact
budget (quote save/render: 144 trips), and request-timing passed all ten budgets,
spans, log cardinality, model and after-work checks.

### Evidence

Run the dedicated browser checks with:

```sh
npx vitest run --config foundry/tasks/SB-110/evidence.config.ts
```

Representative screenshots (all synthetic):

- [Horizon zh-TW saved desktop](screenshots/horizon-zh-TW-saved-1440.png)
- [Horizon zh-TW issued phone, large amounts](screenshots/horizon-zh-TW-issued-390.png)
- [Print English new desktop](screenshots/print-en-new-1440.png)
- [Print English incomplete phone](screenshots/print-en-incomplete-390.png)
- [Print English issued phone](screenshots/print-en-issued-390.png)

### Not verified / remaining acceptance

- Hosted acceptance is **waiting for the Product Director**. The PR stays draft.
- No hosted deployment, migration, seed, settings change or Test site workflow; no
  paid evaluation and no work on #107.
- No Safari/Firefox, real mobile device or assistive-technology audit. Keyboard and
  responsive evidence above is local Chromium, not a claim of exhaustive accessibility.
- No new visual PDF comparison; the renderer and issue snapshot rules are unchanged.
  Existing automated PDF/lifecycle regressions passed in the full check, including
  preservation of the original issued snapshot and PDF bytes across a revision.
- GitHub CI for the implementation commit has not run yet.


## Fix round 1 — 11 December 2026

Owner-authored Reviewer comment 7604115236 was checked in GitHub metadata. This is
round 1 of 3. Items #112, #113, #114 and tab placement are outside this change.

Changed all nine requested presentation points:

1. Column headings stay on one line; actions retains a screen-reader-only heading.
2. Blank item names have no price-history control. Named items use the same quiet
   history appearance, including while unavailable because the unit is blank.
3. Add item and Add section use the same control size. More uses the same disclosure
   menu component as the ellipsis controls, with no native triangle.
4. Move to Quote is a normal-width secondary control beside the saved notice on
   desktop, and full width on a phone.
5. Version headings appear only when issued and draft actions coexist. The issued
   quote number appears once in that panel in either case.
6. Section and line menus sit at the right edge on desktop and phone.
7. Item description takes the flexible table width; remarks are narrower.
8. PDF and Revise have matching secondary styling, including ink text.
9. Phone unit, quantity, unit price and amount share a row; empty read-only remarks
   have neither visible label nor empty row.

Verified:

- Focused regression run: **55/55**, editor, issue panel and price-list experience.
- Real-browser evidence: **3/3**. All 33 synthetic screenshots refreshed. Added geometry
  checks for menu right edges, nonwrapping headings, and four phone amount cells sharing
  one row with no cell overflow. Includes Horizon's NT$4,000,000 line.
- **Requested Back check passed in all four combinations** (print/Horizon × en/zh-TW):
  navigate from Projects to a quote, type, save, press browser Back once; the browser
  returns directly to Projects with no native dialog, no app dialog and no extra press.
  The leave-guard code did not need changing. Results are in `screenshots/inspection.json`.
- Visual inspection: print zh-TW new/saved desktop, new phone and Horizon issued phone.
- `git diff --check` passed. The first full check passed 2,414 tests / 280 files,
  production build and exact database-trip budgets, then failed one request-timing
  quote-save sample at 160 trips (required 144). An unchanged targeted rerun passed
  all ten timing/query budgets at 144. No budget, pass mark or production behavior was
  changed to bypass this. **The final full `npm run check` passed, exit 0**, including 2,414 tests in 280
  files, production build, exact trip budgets and all request-timing checks. The
  intermittent first result remains recorded here; its cause is not established and
  this round does not claim to fix it. No code changed between these reruns.

Not verified: hosted acceptance, other browser engines, physical mobile devices or an
exhaustive assistive-technology audit. No hosted work or paid evaluation. PR stays draft
for the Product Director. Financial behavior, server policies, PDF and schema stay unchanged.

GitHub CI for the round-one implementation commit is pending at submission.
