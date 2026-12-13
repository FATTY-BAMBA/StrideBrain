# Verification — Part 1

Started from merged main `13268af`. Owner authorship was checked for issue addition
7607765461 and PR answer 7653643983. The answer confirms centred 480px identity
sheets; it is not provisional and does not use a fix round. `/preview` is unchanged.

## Initial build — 9af34b0

### Changes

- Shared flat Panel surface for tables, row lists, forms and facts; subtle workspace
  background and sidebar divider. Quote Paper and identity shadows remain.
- Lists/records cap at 1280px, workspace forms at 720px, ordinary pages at 1120px,
  quote at 1500px. Workspace containers share the main-area left edge; identity
  sheets retain their separate 480px token. The token gate pins the new sizes.
- Light table headings and row dividers, stretched record links, aligned FactsList
  values, outline next steps, secondary search/filter and consistently styled buttons.
- PageHeader precedes job tabs; its authorized layout supplies the parent link and
  Ask action at the same left edge on every tab. Job chat state stays in the job layout across tab changes and resets
  on membership/job/locale changes. No server action, model or financial rule changes.
- Removed the Prices route loading boundary: it left the native GET list hidden
  without JavaScript. Submission still uses the existing GET form and pending notice.
- Section headings sit above sheets without a heavy divider. DESIGN_SYSTEM.md
  records these Part 1 rules and explicitly leaves Part 2 pending.

### Initial local verification

Final local screenshot/interaction sweep passed (Playwright, Chromium, synthetic local PostgreSQL).
`npm run check` passed on 13 December 2026 (Asia/Taipei), Node 24 in the local
Docker test environment: formatting, design-token gate, lint, TypeScript, all
2,468 tests across 284 files, production build, database-trip checks and
request-timing/diagnostics parity checks. The existing Prisma default-export lint
warning remains non-fatal. No tests were skipped in the complete suite.
`git diff --check` passed. Initial GitHub CI passed, confirmed in reviewer comment 7656168211.

Evidence: [initial 83 screenshots and route index](https://github.com/FATTY-BAMBA/StrideBrain/blob/9af34b086c819d70b39e5f9faceb3e8dc0c23ad8/foundry/tasks/SB-113/screenshots/README.md), with measured
[manifest](screenshots/index.json). At 1920px all six requested views for both the
print owner and design-firm manager have title, tabs when present, Ask when present,
and first block at x=288 (zero difference). Identity is 480px wide at x=720.
All 78 繁中 captures at 1920/390px passed the page-overflow assertion. Four English
captures cover Home, orders, an order and Quotes. Native GET filtering passed with
JavaScript disabled on Orders, Quotes, Prices and Clients. The record-row click,
phone menu keyboard control and typed-question retention across job tabs passed.

Visually reviewed the client form at 390px, quote at 390px, Actions at 1920px and
identity at 1920px, plus the desktop orders/overview during the preceding sweep.
Development-server indicators are visible in some screenshots.

Regressions cover header slot order/context, shared sheet semantics, facts alignment,
width-token rejection, chat reply persistence and membership isolation. The local
Playwright sweep exercises print-shop owner and design-firm manager alignment,
the route inventory as design-firm owner, native list filtering without JavaScript,
row hit area, phone menu keyboard operation and unsent chat retention across tabs.

Screenshots are synthetic local data. The manifest records requested routes, final
routes after redirects, HTTP status, viewport and alignment/overflow measurements.
Redirect-only and denied routes show their actual destination/state, not an invented
successful page. Representative screenshots were visually inspected; the capture
inventory is broader than the manual visual review.

### Initial boundaries / not verified

- Hosted acceptance is waiting for the Product Director; PR remains draft. No
  deployment, hosted migration, seed, setting change or Test site workflow was run.
- No paid evaluation; assistant instructions, model path and server actions are unchanged.
- No Part 2 toolbar autosubmit, FormGrid, read-only conversion, generic state badges,
  date/file formatting or empty-state sweep. Part 2 starts only after Part 1 merges.
- Existing quote-editor, Home and order-page composition is retained, receiving only
  shared presentation rules. Identity layout and `/preview` retain their explicit exceptions.
- No exhaustive assistive-technology, browser-engine or production-data review.

## Fix round 1 — reviewer comment 7656168211

Owner authorship was checked on GitHub. Items 1–7 only; no provisional decision.

- The job layout now owns one identical record header on every tab: parent link,
  record-name h1, stage/data warning, number · client and Ask alone. The tab body
  owns its h2, description, state and actions. Overview omits a second title;
  design-firm comparison stays right-aligned. Run/retry stays in Compare's heading.
- One scoped metadata SQL projection provides name/client/stage and the same warning
  as Overview, with permission-gated quote/cost/evidence metadata. It selects no
  amounts or document bodies. Existing authorization and tenant boundaries remain.
- SectionHeading owns 12px to its next block and 32px between blocks/headings,
  overriding legacy per-page grid gaps and margins. Overview artwork sheets span
  the record width; upload forms retain their 720px cap.
- Orders chips/search share one wrapping sheet. Draft PDF preview is secondary.
  New-job and All decisions retain only their parent context links. Price source
  links use record-name styling, including hover/focus underlines.

### Round 1 checks and evidence

`npm run check` passed on 13 December 2026 (Asia/Taipei), Node 24: format, design-token gate, lint, TypeScript, 2,480 tests in 286 files with no skips, production build, exact database-trip budgets and request-timing/diagnostics parity. The existing Prisma default-export lint warning is unchanged and non-fatal. `git diff --check` passed. GitHub CI for this fix is reported in the Builder comment and PR checks. The scoped header projection adds one SQL command per record render. Measured 3 samples after 5 warmups; only these exact budgets change in both the ordinary and timing-enabled gates:

| Flow                        | Before | After |                  Added |
| --------------------------- | -----: | ----: | ---------------------: |
| Job GET                     |     38 |    39 |                      1 |
| Quote GET                   |     32 |    33 |                      1 |
| Quote draft save and render |    144 |   146 | 2 (two record renders) |

Home 29 (0/1/3/10 compared jobs), Projects 17, closed list 10, search 17,
People 12, Assistant 84 and stage change/render 31 remain unchanged.

Local header parity passed for owner, assigned manager, finance, Viewer and print
owner. Unknown, foreign and unassigned jobs are hidden; Viewer receives no financial
metadata. Unit tests cover permission denial, warning precedence and expiry boundaries.
Browser tests cover every visible SectionHeading's 12px gap, full-width artwork,
720px forms, one filter sheet, single parent links, native GET, phone keyboard,
chat retention and header positions. Preview-button and price-link regressions retain
existing behavior assertions.

[96 fresh local screenshots](screenshots/README.md) and [measurements](screenshots/index.json)
cover both firms. At 1440px, tabs top = 286.5px and Ask top = 210.5px across every tab;
at 390px, tabs top = 331.5px and Ask top = 255.5px. Each record has identical h1 text
across tabs, with exactly one h1. Design project includes Compare. Difference: 0px.

Visually inspected print Quote at 1440px and 390px, print Overview at 390px and design Compare
at 1440px, including the final right-aligned comparison action.

### Round 1 not verified / held

Hosted acceptance awaits the Product Director. No hosted changes, Test site workflow
or paid evaluation. No Part 2 or #114 inner-layout/permission work. The print-owner
Actions permission state and test-site Settings card remain as recorded in review.
No exhaustive screen-reader or additional browser-engine testing.
