# SB-086 verification — fix round 1, 1 December 2026

## Fix round 1 — reviewer comment 7301002084

All four items implemented on the same draft PR. The owner-authored review accepts the existing layout, compact lessons, stage cells and 1,465px English desktop height.

- Visible findings now label both REVIEW_QUOTE and ISSUE_QUOTE actions **Review quote / 審查報價** and use strong. The owner ISSUE_QUOTE destination remains the quote page. Rows without a visible finding retain the original label and plain action.
- DecisionList tags/actions, decisionPresentation and homeExamples use isVisibleFinding. A non-visible claim falls back to the ordinary row sentence and produces no tag, dark button or finding example.
- Home resolves its readable requested project once and passes no examples when that projectKey is present. Job placeholders/context remain unchanged.
- Only Home's textarea uses resize:none inside @supports(field-sizing:content); the base resize:vertical fallback and the job panel remain unchanged.

### Round 1 verification

- npm run check: **PASS — 227 files, 2,166 tests, zero skipped**, including the existing authorization and database suites; format, design, lint, types and production build passed. The existing prisma.config.ts lint warning remains.
- CI run [46579197088](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/46579197088) on b55fdad passed migrations, repeatable fixtures and the complete check. The separate `npm audit --omit=dev --audit-level=high` step failed: cross-spawn 7.0.0–7.0.6 is reported critical (GHSA-ghv9-86vm-4v8m); two moderate Vitest/mocker advisories were also listed. Dependency manifests and lockfile are unchanged from main. This four-item fix round does not change dependencies or weaken the audit gate; overall CI is not green.
- Focused tests: 42 passed. Bilingual cases verify the owner's action label/class/unchanged destination, a non-visible claim, and requested-project Home with no examples (ordinary Home retains them).
- Four refreshed local production-build screenshots in screenshots/round-1. Browser checks verify the owner finding action in both languages at both widths, its unchanged quote destination, no examples with ?project=PRJ-ACTIVE-003, no overflow, no text below 13px, no button/link-button below 44px, and computed resize:none in a browser supporting automatic sizing.
- First-decision top at 390px: **647.875px zh-TW / 671.125px en**, both below 700px. Desktop heights remain 1,326px / 1,465px.
- The initial screenshot script used innerText, which adds a flex-layout line break between label and arrow. It was corrected to compare textContent; application code and expected labels did not change.

| Owner Home | 1440 | 390 |
| --- | --- | --- |
| zh-TW | [Screenshot](screenshots/round-1/zh-TW-owner-home-1440.png) | [Screenshot](screenshots/round-1/zh-TW-owner-home-390.png) |
| en | [Screenshot](screenshots/round-1/en-owner-home-1440.png) | [Screenshot](screenshots/round-1/en-owner-home-390.png) |

**Provisional:** the revised all-visible-findings Review quote/strong rule is authorized for building by review 7301002084 and awaits Product Director confirmation before merge.

**Not verified/performed:** hosted acceptance, live-model answers, paid evaluation, hosted changes or #87 work. No manual test on a browser lacking field-sizing support; its existing vertical-resize base rule is retained. The Product Director still owns test-site acceptance; PR stays draft.

## Initial build evidence (before fix round 1)

The original report below describes 6b1eb92. Its ISSUE_QUOTE plain-button rule is superseded by the round 1 rule above; original screenshots are retained as historical evidence.

Built from main `d105d0f`, on `build/sb-086-home-v2`, draft PR #88.

## Delivered

Followed issue #86's sequence: shared strong button/panel/header/heading options; one shared calendarDate helper and trusted firm-time-zone read; Home columns, decisions, strip and lessons; Home-only ask card, capability-filtered examples and local clearing; design documentation and screenshots. No migration, permission, assistant instruction or tool changes.

Home reads time zone and assistant availability from its own organization. The existing authorized project projection includes aiExcluded; that flag stays server-side. Examples use the same loaded Home rows (a named finding must be in the visible first five), preserve order, apply maySuggestFollowUp, and stay within the existing question bound. No extra lookup or model call builds the examples.

## Verified

- `npm run check`: PASS, 227 test files / 2,162 tests, zero skipped, with Node 24 and isolated local PostgreSQL databases. Format, design token gate, lint, TypeScript and production build passed. One pre-existing prisma.config.ts lint warning remains.
- Tests cover the same firm date in the header and closed-job calculation at 23:59 and 00:00 Taiwan time against a UTC clock; zero/one/many context copy; examples for owner, project manager, finance and Viewer in both languages, exclusion and absent data; finding tags and strong only for Review quote; DOM order and browser-local clearing/focus; existing assignment, tenant and amount-denial tests.
- Local production-build Playwright: 20 screenshots across owner Home, owner answer card, Viewer Home, all decisions and empty firm, each in en/zh-TW at 1440/390. No horizontal page overflow, text below 13px, or button/link-button below 44px in measured states. Viewer pages contain no NT$ amounts.
- Actual Tab traversal matched the recorded DOM control order on desktop in both languages. Clear removed the conversation, restored textarea focus, restored examples and made zero POST requests.
- Synthetic local comparison for Active Design Project 03 produces a finding/tag and its example. Issue quote stays plain even when it has a finding. The dark Review quote variant is covered by the component regression test.
- Answer-card screenshots use a scripted local provider response that selects server-generated quote fact refs. Database reads, validation, rendering and form submission are real local code; no external provider was called. These are UI evidence, not live-model quality evidence.
- Fresh zh-TW Home font transfer: 735,224 bytes (below 1.5 MB). Committed local fonts only.

## Layout measurements

| Locale | Width | Full page height | First decision row top |
| --- | ---: | ---: | ---: |
| zh-TW | 1440 | 1326px | 452.7px |
| zh-TW | 390 | 2293px | 647.9px |
| en | 1440 | 1465px | 504.7px |
| en | 390 | 2434px | 671.1px |

Both phone results meet the 700px acceptance line. English desktop is taller than the approximate 1,300px goal because examples and the stage strip wrap; no text or row is omitted to force the height. Chinese desktop is 1,326px. Full machine measurements are in screenshots/measurements.json.

## Test-run history

The first full run found two affected fixture assumptions (the explicit project projection and an empty-organization test without an organization row); both were corrected. A later full run timed out at the unchanged 5-second limit in the existing assistant empty-awaiting scenario. Its 14-test file passed independently in 3.69s; the subsequent complete check passed all 2,162 tests. No timeout, pass mark or test retry was changed.

## Tab order of Home

After the unchanged shell/skip navigation, main content is:

1. New job (owner only).
2. Question textarea, Ask, Turn into a new job (when drafting is available).
3. Example questions in the server order (first two at 390px, up to three on desktop).
4. Each decision's comparison hint link when present, then its row action; subsequent rows follow in decision order. Notices and View all follow when present.
5. Inquiry, Quote, Confirmed, Work, Closed links.
6. Closed-job name links in their displayed order.

With a conversation: Clear comes on the label row, then existing answer links/follow-ups, then the composer. It is hidden during pending work and while a draft-job form is open. Exact measured desktop lists are screenshots/tab-order-en.json and screenshots/tab-order-zh-TW.json.

## Provisional decisions awaiting the Product Director

As explicitly authorized in #86: Home/all-decisions panels; restricted strong button; outline New job on Home; example conditions/order/wording; Clear conversation; firm date format; new placeholders; Turn into a new job; all new copy. These remain awaiting confirmation before merge.

## Not verified / not performed

Hosted acceptance is waiting for the Product Director (owner, project manager and Viewer, real example answers, clearing and destinations on the test site; phone inspection by the Product Director). No hosted deployment, migration, seed or setting change. No paid evaluation or live Gemini run. No #87 work. The job-draft form's existing end-to-end save flow was not manually repeated for this layout-only change; its existing automated tests pass. PR stays draft.

## Screenshots

All are local synthetic evidence from the final code. The answer-open state is scripted as described above.

| Scenario | zh-TW 1440 | zh-TW 390 | en 1440 | en 390 |
| --- | --- | --- | --- | --- |
| owner-home | [zh-TW 1440](screenshots/zh-TW-owner-home-1440.png) | [zh-TW 390](screenshots/zh-TW-owner-home-390.png) | [en 1440](screenshots/en-owner-home-1440.png) | [en 390](screenshots/en-owner-home-390.png) |
| owner-answer | [zh-TW 1440](screenshots/zh-TW-owner-answer-1440.png) | [zh-TW 390](screenshots/zh-TW-owner-answer-390.png) | [en 1440](screenshots/en-owner-answer-1440.png) | [en 390](screenshots/en-owner-answer-390.png) |
| viewer-home | [zh-TW 1440](screenshots/zh-TW-viewer-home-1440.png) | [zh-TW 390](screenshots/zh-TW-viewer-home-390.png) | [en 1440](screenshots/en-viewer-home-1440.png) | [en 390](screenshots/en-viewer-home-390.png) |
| all-decisions | [zh-TW 1440](screenshots/zh-TW-all-decisions-1440.png) | [zh-TW 390](screenshots/zh-TW-all-decisions-390.png) | [en 1440](screenshots/en-all-decisions-1440.png) | [en 390](screenshots/en-all-decisions-390.png) |
| empty-firm | [zh-TW 1440](screenshots/zh-TW-empty-firm-1440.png) | [zh-TW 390](screenshots/zh-TW-empty-firm-390.png) | [en 1440](screenshots/en-empty-firm-1440.png) | [en 390](screenshots/en-empty-firm-390.png) |
