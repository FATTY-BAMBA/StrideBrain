# Verification — Part 1

Started from merged main `13268af`. Owner authorship was checked for issue addition
7607765461 and PR answer 7653643983. The answer confirms centred 480px identity
sheets; it is not provisional and does not use a fix round. `/preview` is unchanged.

## Changes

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

## Local verification

Final local screenshot/interaction sweep passed (Playwright, Chromium, synthetic local PostgreSQL).
`npm run check` passed on 13 December 2026 (Asia/Taipei), Node 24 in the local
Docker test environment: formatting, design-token gate, lint, TypeScript, all
2,468 tests across 284 files, production build, database-trip checks and
request-timing/diagnostics parity checks. The existing Prisma default-export lint
warning remains non-fatal. No tests were skipped in the complete suite.
`git diff --check` passed. GitHub CI is pending the implementation push.

Evidence: [83 screenshots and route index](screenshots/README.md), with measured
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

## Boundaries / not verified

- Hosted acceptance is waiting for the Product Director; PR remains draft. No
  deployment, hosted migration, seed, setting change or Test site workflow was run.
- No paid evaluation; assistant instructions, model path and server actions are unchanged.
- No Part 2 toolbar autosubmit, FormGrid, read-only conversion, generic state badges,
  date/file formatting or empty-state sweep. Part 2 starts only after Part 1 merges.
- Existing quote-editor, Home and order-page composition is retained, receiving only
  shared presentation rules. Identity layout and `/preview` retain their explicit exceptions.
- No exhaustive assistive-technology, browser-engine or production-data review.
