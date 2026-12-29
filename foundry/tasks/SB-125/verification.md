# SB-125 verification

## Reproduction on main

On `e079661`, Chromium loaded Clients at `?search=old` with the external scripts held. I entered “early text” and pressed Tab. Before enhancement the input showed “early text”. After enhancement it reverted to “old” at the same URL.

A filter trace also showed why a listener on the form alone can miss a change. After Forward to Accepted, the browser dispatched input with an empty selection before enhancement. By the change event, hydration had restored Accepted and the browser submitted Accepted again.

## Behaviour and evidence

The server-rendered toolbar installs a temporary input listener in the window capture phase. It records edits only on controls belonging to its own form. The script is static, with no interpolation of application data. The toolbar removes the listener at hydration and consumes each edit once. An edited select submits through native GET. Text alone stays local. An untouched control takes its value from the address even if the browser restored stale form state.

Local Chromium with synthetic data exercised every ListToolbar page. The delayed-script test is in `tests/design/list-filter-loading.ts`.

| Page | Check |
| --- | --- |
| Quotes | A stale Accepted value without an input event reverted to Issued from the address. Clearing Accepted during loading submitted once, dropped status and returned the same rows as the unfiltered list. |
| Orders / Projects | The print firm's stage control uses navigation links. Clearing Inquiry during loading returned to all open orders, including a quote-stage order. Early search text survived, Enter submitted and Back restored the earlier query. |
| Clients | Early search text survived, Enter submitted and Back restored the earlier query. |
| Prices | Early search text survived, Enter submitted and Back restored the earlier query. |

The existing Quotes history sequence from `oneLookBrowser` passed 20 consecutive times using a temporary local loop over the unchanged block in fresh browser contexts. Each run selected Issued, selected Accepted, went Back and Forward, then cleared status. No retries, longer timeouts or extra waits. The loop is outside the committed suite.

## Full check

`npm run check` passed on Node 24 with synthetic PostgreSQL. All 2,541 tests in 288 files passed, including native GET status filtering with JavaScript disabled, the delayed script cases and the original history check. Production build, trip counts and all ten timing budgets passed. The existing Prisma configuration lint warning remains.

The Projects escape test compares every script against the single static script in a clean render and checks the untrusted string stays literal in the search input. No search text enters the script.

## Pending

Hosted acceptance awaits the Product Director. Chromium was the only browser used locally. No paid evaluation or hosted work.
