# Verification

Read issue #92, AGENTS.md and owner-authored comments 7348140012 / 7348269619.
Base is merged main cd2c1dc. The latter comment resolves failure isolation with
two sequential units and revised caps (17/11), replacing the original one-unit/14 cap.

Delivery evidence is recorded below. Provisional defaults are recorded in build-contract.md
and await Product Director confirmation. No paid evaluation or hosted work.

## Step 1 — shared decisions

Commit `efacf2b`: extracted the permission-preserving decision conversion. Home assertions unchanged. Full CI check passed in run [46904332100](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/46904332100), including real migration/seed/verify commands, isolated tests, build and trip budgets.

Local Mac-to-Docker attempts did not pass: the first hit existing assistant/evidence timing timeouts; the single-worker retry hit existing internal-review timing limits. The focused Home run passed 108 tests and timed out its existing five-second timing test. No limits or assertions were relaxed. Subsequent checks run in a local Linux Node 24 container beside the local PostgreSQL service to remove that transport overhead.

Step 2 is in progress. Existing Projects-page test changes so far: service mock follows the new paged factory, and the two execute-call assertions include the validated default query. No Home assertion changed.

## Step 2 — paged service

Local Linux Node 24 `npm run check` passed: 250 files / 2,246 tests, build, harness safety tests and exact wire-trip budgets. Open Projects 17, closed 10, search 17; stage change/render 31. Other flow budgets unchanged. New 5/60-job test has equal reads and proves a high-priority saved draft sorts onto page one from beyond its reference boundary. Real failed SQL in the next-step unit retains committed list rows without retry or a leaked barrier error. Owner/manager/viewer counts equal Home; shared decisions match; unauthorized name/reference searches match an empty search's rows/count/read count; literal wildcards and bilingual case-insensitive search pass.

Updated only Projects mocks/call expectations in `tests/projects/projects-page.test.ts` and the Projects cases within `tests/home-desk/experience.test.ts`: the paged service receives the validated query; group fixtures represent repository-filtered results. All Home assertions remain unchanged. The initial full attempt found these old mocks and was stopped; the corrected complete run passed. No database migration, policy, grant or barrier change.

## Step 3 — one list

`npm run check` passed locally: 251 files / 2,247 tests, production build and all ten budgets unchanged from step 2. Page uses PageHeader, shared FilterNav, native GET FilterForm, one Table with caption/headers, search summaries and empty states. One table markup is stacked below 599px with explicit table/row roles and retained headers; browser accessibility and screenshots remain for final evidence. Home next-step presentation is shared, with only the specified saved-draft/read-only-acceptance label overrides.

Old Projects UI assertions now expect one table rather than eight sections, closed-only date columns instead of a default closed section, no-jobs states instead of eight empty headings, and the open link as current for an invalid group. The Projects selectors in `tests/home-desk/experience.test.ts` now target the single tbody. Home assertions are unchanged. The stage form is intentionally retained until step 4 so its real counter continues to exercise the existing write flow.

## Step 4 — stage panel

`npm run check` passed: 252 files / 2,250 tests, build and all budgets. The real counter now opens the row panel and alternates Inquiry/Quote (`DISCOVERY`/`QUOTE_REVIEW`), waiting for the returned stage button; stage change/render stays 31 trips. The existing server action is byte-for-byte unchanged. Its existing revalidation refreshes the list without a duplicate refresh request.

New interaction tests cover one panel, disabled unchanged group, real expected stage (`DESIGN`), four mapped choices, fresh opening idempotency keys, Cancel/Escape focus, conflict alert, Viewer/closed denial, success focus on the remaining row or notice, and message removal on remount. Old Projects control assertions now expect a collapsed stage button and no select until opened. Search/filter navigation resets its local form/panel state.

## Step 5 — group labels on related screens

`npm run check` passed: 253 files / 2,254 tests, build and unchanged budgets. New bilingual client-list and job-header tests cover DESIGN → Inquiry, PROCUREMENT → Confirmed and HANDOVER → Work, without mutating those stored values. No existing assertion changed in this step.

## Step 6 — wording and browser preparation

`npm run check` passed before and after the responsive corrections: 254 files / 2,258 tests, build and all ten budgets. New-job entry/title now agree with Home; the description names the displayed Quote group. Unused eight-section/help/filter copy and old form styles were removed. Literal `{n}` in a search and `{stage}` / `$&` in a job name are preserved by regression tests.

Local production-browser checks already proved real audited saves, Cancel/Escape focus, filtered-out success focus, and a genuine optimistic-conflict alert. Initial capture was stopped first by an over-broad test selector (it counted the shell's current navigation links), then by a real 24px Clear search target on mobile. The selector was scoped to the stage nav; Clear search is now 44px. Visual inspection also corrected shared CSS overriding the 320px search limit and row-action alignment. The Projects table can shrink at the 200% layout viewport. The mobile accessibility tree retains table, columnheader, rowheader and cell roles. Final complete capture remains pending after item 11.

Reproducible local capture: build, then run `node tests/projects/capture-projects.mjs` with the local owner DATABASE_URL. It creates and destroys its own synthetic database and restricted application/identity logins, blocks external fetches, disables AI, and never touches hosted state. Screenshot helper scripts contain fixture identifiers only under tests/.


## Step 7 — final removable wording change

The only production change in this final step is `stageGroups` 施工 → 執行; English remains Work. Its consumers supply Home, Projects and the assistant tool description, filter summary and job-group facts. A new bilingual test checks those three assistant surfaces; one literal Home example expectation changes with the word. Home behavior assertions, recorded questions, recorded answers, model instructions and pass rules are unchanged.

Free replay passed 252/252 recorded selections from run 45804259788, with no discard or wrong value. The current deterministic evaluation also passed all 118 cases through three rounds with the fake provider and real scoped records. These are free checks, not paid model performance. The focused run passed 41 tests.

Local final `npm run check` attempts: the first caught the one old Home label expectation, which was corrected. The next passed 2,258/2,259 tests but hit the existing 180-second reseed/immutability timeout. The unchanged retry passed 2,257/2,259: the same timeout plus the existing evidence-panel timing threshold (569ms against 500ms). Earlier steps' full checks and step-6 CI were green. No test or timing limit was relaxed. Final full-suite acceptance is checked in CI; its result is linked in the Builder report to keep item 11 the last commit.


## Step 8 — final local browser evidence and trip counts

Final production build and all ten wire-trip budgets passed. Local Playwright passed 60 checks and produced [54 screenshots](evidence/README.md): every requested list state in en/zh-TW at 1440px/390px, plus manager, conflict, filtered-out success and 200% layout evidence. No page overflow, no clipped table, no money, no browser page errors; mobile page controls meet 44px. Keyboard Enter/Escape/Cancel and real saves verify focus, actual stage and one new audit event. Optimistic conflict is exercised against a real changed row. Search, filters and both paging directions work with JavaScript disabled. No-jobs states hide search and filters; Viewer has no stage controls.

One table markup uses CSS below 599px. Browser accessibility snapshots retain table, columnheader, rowheader and cell roles. Representative final desktop, mobile, conflict, success, empty and 200% screenshots were visually inspected. 200% evidence uses a 720 CSS-pixel viewport at device scale 2, equivalent to the layout viewport of 1440px at 200%; manual browser zoom and assistive-technology testing were not performed.

| Flow | Trips |
|---|---:|
| Home | 27 |
| Projects | 17 |
| Job list, closed | 10 |
| Job list, search | 17 |
| Job | 38 |
| Quote | 32 |
| People | 12 |
| Assistant | 84 |
| Stage change and render | 31 |
| Quote draft save and render | 144 |

Each budget uses five warmups and three measured samples, with every sample asserted equal. The separate 5/60-job read-count test passed. The final diff leaves Prisma migrations, grants/policies/functions, the stage action and the original read-unit barrier test untouched. Existing assertion changes are enumerated in [assertion-changes.md](assertion-changes.md).

Not verified: hosted acceptance and timing against #90, other browsers, manual browser zoom, and a real screen reader. No hosted work, Test site workflow, paid evaluation or provider call. Product Director still needs to confirm the three provisional choices: four editable groups/group display labels, no findings on Projects, and 執行. PR remains draft. Final CI and the Builder report are recorded on the PR, with no commit after item 11.


## Review fix round 1 — owner comments 7359172754 and 7359328723

The Reviewer chose option 2: Home and SQL rank 3 remain unchanged. An earlier issued quote remains awaiting the client while its revision is a draft. The new real-database regression creates that state and checks owner (ISSUE_QUOTE), project manager (AWAITING_CLIENT), and Viewer (no quote step). Within every stage group, rows must follow their displayed step priority, with nothing waiting last. It also asserts the relative order of issued-only, revision, unquoted and nothing-waiting jobs. Existing sample-role parity tests now assert ordering too.

Closing dates are calendar dates throughout the paged-list DTO and UI: YYYY-MM-DD in both languages, without time-zone conversion. The unused Organization join and timezone fields were removed. A real-database test changes the synthetic firm's zone to America/Los_Angeles and verifies 2026-02-10 stays unchanged in both locales; UI assertions check the same literal format.

Next-step links use Home's decorative →. Escape from the open row's stage button closes the panel, retains button focus and does not save. Regression tests cover both. The local browser capture also exercises trigger Escape before the existing form-Escape/save checks and asserts the closed date. The optional mobile search arrangement was not changed.

No production Home/decision-source/ranking change, migration, permission grant, stage-action change, assistant change, paid evaluation or hosted work. Hosted acceptance and the original provisional product choices still await the Product Director. Local `npm run check` passed on 3 December 2026 (Asia/Taipei): 254 files / 2,263 tests, production build and all ten unchanged exact trip budgets. The refreshed browser capture passed 60 checks and generated 54 screenshots; the English desktop and zh-TW phone closed/open screens were visually inspected for calendar dates and right arrows. The new trigger-Escape case passed on both widths and in both languages. CI for the single fix push is reported in the Builder comment.


## Hosted acceptance and review fix round 2 — comment 7364366769

The repository-owner Reviewer reports hosted acceptance passed on `4eeaea8` as owner (en/zh-TW), project manager and Viewer. The report covers Home-equal counts, filters, literal/search/non-disclosure parity, calendar dates, stage save/restore and focus, group wording, permissions and 390px layout. Reported medians: open 393ms (12 loads), closed 304ms (8), search 305ms (8), dropping the two slowest; the Reviewer accepts the difference from #90. This is the Reviewer's hosted evidence, not an agent-run hosted check.

The sole remaining change is the phone search row. Below 599px the Projects search form no longer wraps; the field flexes into the remaining space and the button does not shrink. Existing 44px control tokens remain. Desktop styling, shared FilterForm, request behavior and all data/permission logic are unchanged.

The local capture now checks, in every 390px search state in both languages, that field/button share one row, each is 44px high, the field begins at the form edge, the button ends at its edge, and the controls do not overlap. Existing overflow, keyboard, native GET and role checks remain. `npm run check` passed locally on 3 December 2026 (Asia/Taipei): 254 files / 2,263 tests, production build and all ten unchanged exact trip budgets. The local browser capture passed 60 checks and refreshed 54 screenshots, including the phone states in both languages. The English and zh-TW open-list phone screenshots were visually inspected; field and button share one row, both 44px high, without overflow. CI for this single push is reported on the PR.

The Reviewer explicitly says no second hosted run is needed for this fix and will verify its diff/screenshots. No paid evaluation or hosted work was performed. The PR remains draft for final review.
