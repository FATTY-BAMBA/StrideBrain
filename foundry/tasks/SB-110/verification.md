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

## Fix round 2 — 11 December 2026

Owner-authored Reviewer comment 7606745803 was verified in GitHub metadata. The
Reviewer reports hosted acceptance of round 1 on `20cee0a`, deployed by the
Reviewer under Product Director authorization in workflow 48688798179. No agent
hosted operation was performed. Round 2 still awaits Product Director acceptance.

Changed the seven requested items:

1. Line, section and More menus use anchored native top-layer panels. Opening does
   not increase row height; options do not wrap. Remove/Remove section use danger.
   Keyboard Enter, Escape and focus return remain supported.
2. Desktop remarks fit eight full-width characters. Desktop cells retain their
   required widths inside the paper's scroll area. Phone unit/quantity/price/amount
   share one row; large editable and issued values have measured field-fit checks.
3. The quote page uses the full 1500px content-width through the chat wrapper and
   inside shell padding. Other page-width rules and tab position are unchanged.
4. Add item, percentage fee and note focus the first field of their new row.
5. Dirty state compares the domain-normalized document with the saved baseline.
   Removing a zero discount and equivalent decimal spelling return to Saved and
   restore saved totals. No financial computation moves into the client.
6. Issue-review comparison warnings/links require the template's comparison type.
   Print has neither; Horizon retains both. zh-TW uses 含稅總計 consistently.
7. Totals preview runs only for a changed valid draft outside Save. Save cancels a
   queued preview, waits for an in-flight one with a bounded timeout, and does not
   schedule another preview from its saved response.

### Preview regression evidence

The deterministic regression `does not schedule a second totals preview from a
successful Save response` was run against the unchanged `20cee0a` editor in the
local container. It **failed: expected 1 preview, received 2**. The current editor
passes the same assertion. The old effect depended on `view.saved` and ran even
when the draft was clean, so a successful Save scheduled a redundant debounced
preview. Whether that call landed inside the measurement window depended on timing.
A separate regression covers a typing burst, an unresolved preview when Save is
clicked, and no preview from the successful saved response. A local diagnostic
copy of the existing database-trip harness measured the counter immediately
before and after the normal preview request: **16 trips**. That redundant request
accounts exactly for the earlier **160 = 144 + 16** sample. The cause is in this
PR's old preview effect, not a server query change. The final full check retains
144 trips for Save/render and passes all unchanged budgets and timing assertions.
The diagnostic used one cold sample only to measure the preview delta; it is not
used as a replacement for the full warmed budget check. Counts and the negative
control are recorded in `preview-regression.json`. No query budget or pass
criterion was changed.

### Round 2 verification

- Browser evidence: **3/3 passed**, both firms × en/zh-TW, editable and issued,
  with Viewer denial unchanged. Refreshed **45 synthetic screenshots**. At 1920px,
  all four quote-page combinations measure **1500px**, matching content-width.
- Desktop eight-character remarks require 120px including padding and have 126px
  available. At 390px, the editable unit (including native picker and caret),
  quantity and price need 52/69/85px and have 56/70/86px available. Read-only
  values and the NT$399,999,960,000 line amount also remain on one row with no
  overflow. The test copies individual computed font properties when measuring;
  the font shorthand does not reliably include tabular-number styles.
- Line/section/More menus: no row-height growth, fixed top-layer position,
  nonwrapping options, keyboard Enter/Escape and focus return. Adding all three
  line types is covered by editor regressions. Save/Back and leave-dialog flows
  still pass in the real browser.
- Visually inspected the final large editable phone, issued phone, floating menu
  desktop and 1920px page screenshots. The unit field visibly shows both 公斤
  characters with its native picker present.
- Final **`npm run check` passed, exit 0** on Node 24.18.1: formatting, design tokens,
  lint, typecheck, **2,422 tests / 280 files**, production build, exact database-trip
  budgets and all request-timing checks. Quote Save/render remains **144 trips**.
  The editor regression file passes **40/40**. `git diff --check` passes.
- Before this final run, the check caught a ref read in the render helper's call
  chain; saved calculation state now uses React state. A superseded full run was
  stopped to include the final native-picker width fix. Neither is counted as a
  full pass. Existing non-failing Prisma default-export and React act warnings
  remain; no lint/test rule was disabled.
- GitHub CI for this push is pending at submission.

Not verified: round 2 hosted acceptance, Safari/Firefox, physical phones or an
exhaustive assistive-technology audit. No paid evaluation, hosted work or work on
#107 / #112–#114. PR remains draft for the Product Director.

## Fix round 3 — 11 December 2026

Verified owner authorship of Reviewer comment 7607760265. The Reviewer confirms
all seven round 2 items passed on `6716402`, CI was green, and hosted acceptance
ran in Test site workflow 48697812917. This is the third and last authorized fix
round. Only its four requested editor items are changed.

1. Review state is scoped to the issue panel's version/status key. Replacing the
   panel for a newly saved version also removes its old reviewing state, restoring
   Prepare as primary without a reload. Both-language regressions cover Prepare →
   edit → Save → refreshed version and exactly one primary header action.
2. A new dirty edit clears the previous save-result notice. The leave dialog has
   its own save-result state, cleared on cancel or a new dialog save attempt; an
   unrelated previous page save/error does not appear there. Existing incomplete
   and malformed feedback remains.
3. Leave actions use shared `ui.actions` (8px gap) with 16px margin above the row.
4. Apply discount focuses its amount; Remove focuses Apply. Save records the
   submitting control and restores focus when enabled after the request/version
   refresh, including the phone control changing from Save to Prepare. Tests cover
   both successful and failed saves in header and phone controls.

Verified:

- Editor regressions **48/48 passed** (eight added; no existing condition weakened).
- Focused local Chromium flow **1/1 passed** (the three older broad evidence cases
  were not rerun in this round): real print-company zh-TW Prepare/edit/Save, header
  and phone Save focus, discount focus, cleared notice, and leave dialog.
- The browser measured flex actions, **8px gap and 16px margin** at both 1440px and
  390px. Screenshots were visually inspected:
  [desktop](screenshots/round3-leave-zh-TW-1440.png),
  [phone](screenshots/round3-leave-zh-TW-390.png).
- Full **`npm run check` passed, exit 0** on Node 24.18.1: formatting, design
  tokens, lint, TypeScript, **2,430 tests / 280 files**, production build, exact
  database-trip budgets and all ten request-timing checks. Quote Save/render
  remains **144 trips**. `git diff --check` passes.
- GitHub CI for this push is pending at submission.

Not verified: round 3 hosted acceptance, other browser engines, physical devices
or exhaustive assistive-technology checks. No hosted work or paid evaluation.
Tabs/page width, #107 and #112–#114 are untouched. PR remains draft for the Product
Director's test-site recheck.
