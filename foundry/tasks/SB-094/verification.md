# SB-094 verification

Date: 7 December 2026 (Asia/Taipei). Implementation measured: `5701e01037b54000fcf9571299deb7c72d6627fa`. Base main: `fdc1f2d7e24bbb679b4c0c9106d5c040f9852f8c`.

Read AGENTS.md, issue #94 and the owner-authored answer [7472518761](https://github.com/FATTY-BAMBA/StrideBrain/issues/94#issuecomment-7472518761). All three answers are incorporated: inclusive overlapping spans, autocommit statement units, and separate after-response time. No unresolved or provisional product decision remains.

## Delivery

1. Collector and field boundary: static patterns, opaque request id, page/action/route kind, inclusive phase spans, one after-response JSON line. Request keys and phase arrays are released. Driver-level observation counts existing commands without adding SQL.
2. Probes: ping has no identity/database work; request resolves the normal RuntimeContext and permits only an owner. Two firm units execute only `SELECT 1` as probe work. Off and denied probes return empty 404s without diagnostic headers.
3. Exact-on flag and parity: ordinary responses receive no timing headers. Existing assertions and the ten existing trip budgets are unchanged. The on-mode gate is additional. Shared actions use the calling page's static allowlisted pattern; actual paths and queries never enter records.
4. Documentation: `docs/architecture/REQUEST_TIMING.md`, this table and `local-timings.json`.

## Verified locally

- `npm run check` passed on the final implementation `5701e01`: 259 test files / 2,296 tests, production build, existing off-mode trip gate, and the new on-mode timing gate. All 33 targeted timing tests also passed independently. No existing assertion or budget changed.
- The timing tests cover strict field names and marker exclusion from path/query/firm/job names; concurrent request isolation; cleanup; failed requests; exact switch values; disabled response behavior; all probe roles (owner, project manager, finance, Viewer and signed out); and real driver autocommit, COMMIT and failed-query ROLLBACK counting. Probe authorization and on-mode output also pass through actual local HTTP.
- With the flag on: each page/action request has one event. The quote-save flow has three HTTP requests (action/render, page refresh, comparison API) and therefore three events. Their statement counts together equal 144. All request-time spans fit within `totalMs`; after-work and its nested units remain separate. The assistant has two synthetic provider spans and one after-work span.
- All 20 recorded samples of every flow kept the budgets below. Five warmups precede each flow. No sample was removed and no threshold or assertion was relaxed.
- Reviewed the React wrappers for server-only dependencies, unchanged authorization and preserved data-fetch ordering. A body comparison against main found 53 page/action/route bodies identical after removing their wrapper and normalizing whitespace; the other three differ only in formatter-introduced wrapping/parentheses/trailing commas, inspected with `git diff -w`. No UI or business rule changed.

| Flow | Wire commands per sample, off baseline and timing on |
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

## Twenty-sample local phase table

Linux Playwright container, Node 24.18.1, PostgreSQL 17, production Next build, isolated disposable synthetic database, loopback HTTP, signed-in synthetic owner. No external AI provider or hosted application/database was used. The stored data and SQL boundaries are unchanged.

Each phase column is the median **covered elapsed time** across 20 requests: merge overlapping intervals of that phase within each request, then take the median. This avoids counting overlapping units twice. Different phase columns still overlap (identity includes database time) and must never be added. `totalMs` is the server response-boundary measurement. Model and after are zero for these page flows. Raw per-request spans, counts and totals are preserved in [local-timings.json](local-timings.json).

| Page | Identity ms | Connection ms | Unit ms | Model ms | After ms | Server total median ms | Server total p95 ms | Local HTTP median ms | Local HTTP p95 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Home | 4.436 | 0.228 | 25.036 | 0.000 | 0.000 | 34.517 | 40.362 | 42.835 | 49.211 |
| Projects | 4.199 | 0.323 | 18.196 | 0.000 | 0.000 | 26.747 | 34.965 | 34.882 | 44.278 |
| Job | 3.379 | 0.547 | 27.800 | 0.000 | 0.000 | 35.094 | 40.652 | 44.058 | 48.933 |
| Quote | 3.145 | 0.396 | 20.056 | 0.000 | 0.000 | 28.949 | 39.534 | 35.952 | 48.584 |
| People | 4.620 | 0.402 | 13.655 | 0.000 | 0.000 | 22.014 | 27.656 | 32.980 | 42.785 |

Reproduce using the existing `countDatabaseTrips` harness with `{ samples: 20, warmups: 5, requestTiming: true, verifyDiagnostics: true }`, then `verifyTimingRows` from `tests/database-trips/request-timing.mjs`. The harness owns and removes its disposable local database and uses the existing synthetic provider interception. `npm run test:request-timing` runs the same gates with three measured samples and five warmups.

## Not verified / boundaries

- Hosted acceptance is waiting for the Product Director. The draft PR stays draft. No hosted setting, deployment, workflow, migration or seed was changed or started.
- No paid evaluation was run. Local provider timings measure the synthetic response path, not Google latency.
- No conclusion about test-site cold starts, regions, network latency or a speed gain follows from these local measurements. Platform startup before the first application entry is outside `totalMs`; the docs distinguish this from browser/network timing.
- No exhaustive byte-for-byte comparison of every response on main was performed. Off-mode parity is supported by the unchanged existing response/UI/denial assertions, unchanged function bodies, the direct off bypass and unchanged trip gate.
- Implementation CI passed on `5701e01`: [run 47758736854](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/47758736854). The final documentation-only commit’s CI result is reported in the Builder comment.

## Fix round 1 — diagnostics missing-path parity

Owner-authored review [7473336416](https://github.com/FATTY-BAMBA/StrideBrain/pull/95#issuecomment-7473336416) and clarification [7473560811](https://github.com/FATTY-BAMBA/StrideBrain/pull/95#issuecomment-7473560811), verified against GitHub author metadata. The clarification approves replacing missing-path responses **only under `/api/diagnostics/`** with the probes' existing empty 404; it does not consume another fix round.

Added a catch-all for GET, HEAD, OPTIONS, POST, PUT, PATCH and DELETE. It returns status 404, no body, and no Content-Type, Server-Timing or Cache-Control. It reads no request, switch, identity or database and creates no timing collector. The ping/request handlers and all production code outside this catch-all are unchanged.

Verified on 7 December 2026:

- `npm run check` passed: **259 files / 2,298 tests**, production build, original off-mode trip gate and timing-on parity across all ten unchanged budgets.
- Focused probe unit suite: **17/17 passed**, including both switch states and all catch-all methods with identity/database/header/after mocks untouched.
- Real production HTTP: `/api/diagnostics/does-not-exist` and `/api/diagnostics/another/missing`, all seven methods, signed-out/owner/project-manager/finance/Viewer sessions, switch off and on (**140 missing-path cases**). All are identical empty 404s; no database commands or timing records are added.
- All **14 off/denied probe responses** were compared against both real missing-path responses: exact status, Content-Type, Server-Timing, Cache-Control and full body, without normalization. The six permitted responses also passed: enabled ping remains 204 for each identity, and the enabled owner request remains 200 with its two SELECT 1 phase labels and no-store header.
- No existing budget was changed. The prior twenty-sample phase measurements remain historical evidence; they were not repeated for this response-only fix.

No paid evaluation or hosted work. Hosted acceptance remains waiting for the Product Director and the PR remains draft. One fix push; its CI status is reported in the Builder comment.
