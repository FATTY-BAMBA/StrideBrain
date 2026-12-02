# Verification — delivery steps 1–6 complete locally

## Current result

All eight flows meet the approved half-main caps. `npm run check` passed with
248 files / 2,234 tests, zero skipped, five harness tests, build and exact budgets.
The final independent five-warm-up/20-sample run has identical counts in all samples.
CI status for the final push is reported in the Builder PR comment; the CI-only
prerequisite was green before application changes began.

Hosted acceptance and hosted timings for owner, manager and Viewer remain **waiting
for the Product Director**. No paid evaluation or hosted work was performed. The PR
stays draft. Owner comment 7335960536 parts 1–3 are provisional pending Product
Director confirmation. The following sections are the chronological delivery log;
earlier pending items are superseded by the later completed steps.

## Step 1 — baseline

Read issue #90 and verified owner authorship of Reviewer comment 7335010372.
Started from main ecca797. No application changes yet.

Local production recount with the #87 external harness, both restricted logins,
5 warm-ups and 20 samples: Home 67; job list 27; job page 86; Quote 88; People 30;
scripted assistant turn 175. Counts include completion of background timing writes.
The eight-flow recount and portable counter/budget test are complete.

No paid evaluation or hosted work. No implementation acceptance claimed yet.

Step 1: all eight exact-count checks passed with the portable counter (three measured
samples each). Main counts: 67 / 27 / 86 / 88 / 30 / 175 / 53 / 296; final caps:
34 / 14 / 43 / 44 / 15 / 88 / 27 / 148. Added one temporary organization read inside
the firm-list unit: Home failed 68 != 67. Removed it before the full check.
See evidence/budget-negative-control.txt. No existing assertion changed.

`npm run check` passed at the end of step 1: 241 files / 2,206 tests, zero skipped,
format/design, lint (existing prisma.config.ts warning only), typecheck, production
build, then all eight exact-count budgets (three measured samples each). Existing
assertions are unchanged. The deliberate extra query is removed.

Before step 2, clarification is needed on the literal no-assertion-change security
gate: tests/runtime-context/server-context.test.ts asserts two read units and an
account repository call, plus failure of that call. Item 4 asks account data to
come from the identity read. Ask whether structural/count/failure-injection
assertions for eliminated reads may be updated while preserving all output and
security assertions. No application optimization has started.

Not completed: steps 2–6, final half budgets, authority-revocation regression, final
free replay and after inventory/timings. Hosted acceptance waits for the Product
Director. No hosted work or paid evaluation. CI for the new commit is pending.

## CI prerequisite — reviewer 7335960536

The owner-authored clarification permits exact structural assertion changes only
for reads removed by the corresponding scope item. Parts 1–3 are provisional,
awaiting the Product Director. Names must remain beside RuntimeContext, never on
it; all output and security assertions remain binding. The assertion-change
ledger will name each file/test, before/after value and scope item.

The original CI run 46813485903 was cancelled at the job's 25-minute limit;
its budget counter was unbounded. Local Linux reproduction (Playwright 1.62.1,
Node 24, production build, restricted database logins) reproduced the stalled
write-response wait. The server emitted response finish/close, the UI was no
longer busy and counts reached 53/296, while Chromium never completed
`response.finished()`. Full Chromium reproduced it too. The counter now waits
for the committed stage/version and rendered preview totals plus completed
server responses. It still waits for the complete write/render and checks exact
counts; it does not accept a response merely because headers arrived.

A separate Linux localhost mismatch was reproduced: `listen("localhost")` bound
`::1`, whereas Node fetch attempted IPv4 and returned ECONNREFUSED. All counter
connections now use explicit 127.0.0.1.

Every operation has a deadline; overall work has a six-minute deadline and an
independent seven-minute hard limit. Browser/server/database cleanup have separate
5/5/15-second limits. Failures identify flow and step. Server diagnostics contain
allowlisted error names/codes only. Each completed flow prints its name/count.
No application, security gate, trip budget or existing assertion changed.

Linux: all eight original exact budgets passed (5 warm-ups, 3 samples each):
67 / 27 / 86 / 88 / 30 / 175 / 53 / 296. Four harness regression tests cover hung
responses, independent cleanup, nested failure identity and diagnostic redaction.
Full local `npm run check` passed on 128ddb5: 241 files / 2,206 tests, zero skipped,
production build, four harness regressions and all eight exact-count budgets. CI
run 46819475030 passed the existing tests/build but failed in the remaining assistant
`response.finished()` wait after 43.7 seconds of the budget step. It exited with
`Assistant/response body: TIMEOUT` and completed cleanup, rather than reaching the
job limit. The same rendered-result/server-completion check now covers the assistant.
Five harness regressions also check early response rejection during a pending click.
CI prerequisite is now green on 950ab0a: run 46821057505. The budget step took
24.4 seconds (06:06:42.980–06:07:07.404 UTC), with all eight original counts.
Step 2 began only after that result.

Refreshed before timings with the corrected counter: five warm-ups and 20 measured
samples for all eight flows. `evidence/main-counts.json` holds the results and first
measured transaction inventory. `evidence/counter-linux.txt` records the Linux
budget pass. The final before/after timer stops at the rendered result; the server completion
quiet period is checked outside the timer. The refreshed baseline for that final
method passed at 950ab0a (20 measured samples per flow). It is not compared against the earlier response-only timing.

## Step 2 — identity and shell

Both identity adapters use one joined snapshot. Real sign-in uses exactly three
identity-data reads including the library's two session/user reads. The existing
identity connection-role validation remains unchanged. Names and area settings
stay beside RuntimeContext; context keys/results are pinned. GetWorkspaceAccount
still performs its three ID checks. No email is selected for the shell.

Restricted-login Postgres tests cover two members in two firms, both languages
and both sign-in modes; deactivated people get neither context nor names. Removing
project:read is effective on the next resolution, and the list use case refuses it.
Existing identity/sign-in focused tests passed (51), plus 3 new snapshot tests.

The catalog reuses the identity's firm area unit. Read-only quote loaders and
Settings reuse the request's catalog. Writing transactions retain their existing
fresh catalog/person checks and isolation levels. No independent loaders were
combined, and no grant, policy, migration or RuntimeContext field changed.

Measured counts: 55 / 15 / 74 / 60 / 18 / 169 / 35 / 212. Every flow dropped; the
exact budgets change in this implementation commit. `npm run check` passed:
242 files / 2,210 tests, zero skipped; format/design/lint/typecheck, build, five
counter regressions and all eight exact budgets. Existing prisma.config.ts warning
only. Related job-type rows still involve Prisma's separate relation reads; those
belong to the step-3 duplicate-record audit, not a second catalog-loader call.
See assertion-changes.md for the complete assertion ledger.

## Step 3 — request permissions and repeated records

A React render-local sidecar owns read promises for exactly one authenticated
request; RuntimeContext has no new field. Membership comes from the fresh identity
snapshot; common project permission/policy/address reads share one protected read.
The assistant's tool workspace explicitly opts out: a model step must not reuse
render authority. Writers receive no read scope and retain their checks/transactions.

The catalog is one joined read after identity, with the same canonical revision.
The workspace database projection joins its related rows in one statement; exact
fixed-decimal formatting and relation ordering match the old projection for every
fixture job. Independent workspace, review and quote loaders still overlap; the
internal-review transaction is unchanged. Quote draft/issue readers share the job,
client and saved draft, while writes and later requests reload them.

`npm run check` passed: 244 files / 2,215 tests, zero skipped, production build,
five harness regressions and all eight exact budgets. New tests cover scope
isolation, locale sharing, missing/unreadable parity, catalog revision, all-job
projection equivalence, quote sharing and write/new-request freshness. Counts:
49 / 9 / 38 / 33 / 12 / 163 / 23 / 146. No existing result/security assertion changed;
the eight exact-count changes are in assertion-changes.md. Evidence is in
`evidence/step-3-counts.json`. Home batching and assistant steps are still pending.

## Step 4 — Home batching

Closed-job lessons select the latest qualifying quote and actual per job in one
batch, then batch their lines, evidence and conflicts. The existing RepeatableRead
transaction remains. Structural readers select no financial relations. A regression
compares every batched record with its one-job result, with the same exact query
count for one and three jobs. Home and the new-job affordance share the render's
settings; actual model work does not receive that render cache.

All 108 existing Home tests passed unchanged. `npm run check` passed on the final
rerun: 245 files / 2,216 tests, zero skipped; build, five counter regressions and
eight exact budgets. Home is **27** (was 49 at step 3; main 67; cap 34). Other counts
are unchanged. One earlier full attempt hit widespread machine pauses/timeouts
(8,462 seconds across the suite); no timeout or assertion was relaxed. An initial
lint import-style error was corrected before the passing run.

See `read-audit.md` for duplicates and per-row reads fixed or retained, with reasons.
The new batch-count regression counts Prisma query events (9), which omit the
underlying driver's BEGIN/COMMIT; the production wire counter includes both.
`evidence/step-4-counts.json` records the wire inventory. Assistant step 5 remains.

Recovery note: the temporary checkout and running step-5 check disappeared during an execution-session interruption. GitHub retained dfbe02f (step 3; CI run 46850006074 passed). Step 4 was restored from this chat’s recorded edits into a persistent checkout and `npm run check` passed again (2,216 tests and all eight exact budgets). Its trip inventory was recaptured. The interrupted step-5 check is not counted as a pass.


## Step 5 — assistant transaction steps

Each initial read, tool, reservation and answer-authorization step owns a fresh
membership snapshot and its own short-lived row map. Model calls execute after
reservation commit. The original advisory lock, fresh in-transaction membership
and firm checks, call cap, usage writes and their results remain. Quote/history
retain Serializable; Home/price tools retain RepeatableRead and read-only protection.
A no-source canSend check opens no empty transaction. The separate final
question-identity guard stays in its original position. Timing checks and upsert
share one writing transaction. The quote issue reader now gets line descriptions
from the shared saved-version items; writers keep their own reads.

`npm run check` passed in the recovered checkout: **246 files / 2,220 tests**,
zero skipped, production build, five counter regressions and all eight exact budgets:
**27 / 9 / 38 / 32 / 12 / 84 / 23 / 144**. All are below the approved half-main caps.
The existing free replay tests pass unchanged, including the run-45804259788
252/252 regression. No paid call was made. Existing prisma.config.ts lint warning
and a local Next.js notice about an unrelated parent lockfile only; no check failures.

Four added Postgres regressions prove fresh authority on the next step, revoked
assignment and missing-job parity, protected/isolation-preserving tool reads,
and concurrent reservation cap plus fresh disabled-firm refusal. Existing assistant
instructions, tool output, answer checks, cases and replay fixtures are unchanged.
No security or output assertion was changed. Exact-count changes are listed in
assertion-changes.md. No grants, policies, migration or tenant-barrier changes.


## Step 6 — final inventory and timings

The final production capture uses the same corrected harness method as main:
five warm-ups and 20 measured samples, both restricted logins, scripted model
responses, response/render completion timed separately from trace drainage.
`evidence/final-counts.json` contains counts, all 20 timing samples and the first
transaction trace. `docs/architecture/DATABASE_TRIPS.md` lists every transaction
before and after for all eight flows, with statement types and table names only.
The temporary checkout loss/recovery is noted above; no interrupted check is
counted as passed. Final source and tests were rerun in the persistent checkout.

| Flow | Main trips | Final trips | Cap | Main median / p95 ms | Final median / p95 ms |
|---|---:|---:|---:|---:|---:|
| Home | 67 | 27 | 34 | 80.38 / 137.63 | 38.43 / 47.84 |
| Projects | 27 | 9 | 14 | 46.58 / 55.75 | 20.11 / 32.94 |
| Job | 86 | 38 | 43 | 90.39 / 104.12 | 76.88 / 103.52 |
| Quote | 88 | 32 | 44 | 96.71 / 174.34 | 44.03 / 56.59 |
| People | 30 | 12 | 15 | 77.80 / 395.63 | 32.04 / 47.42 |
| Assistant | 175 | 84 | 88 | 156.55 / 182.30 | 115.75 / 194.00 |
| Stage change and render | 53 | 23 | 27 | 93.26 / 106.41 | 75.10 / 79.46 |
| Quote draft save and render | 296 | 144 | 148 | 212.55 / 253.10 | 178.67 / 223.50 |

Read audit: `read-audit.md` lists each duplicate/per-row read found, its fix or reason
for retention. `assertion-changes.md` lists every existing assertion changed under
the provisional clarification. No visible-result or security assertion changed.
Identity keys, names separation, both sign-in modes, next-request grant revocation,
next-step access revocation, cross-firm denials, writer rechecks, transaction guards,
read-only/isolation and the unchanged free replays are covered by the passing suite.
The deliberate extra-read failure is in `evidence/budget-negative-control.txt`.

Not verified: hosted page-time comparisons and visual/role acceptance on the test
site. These belong to the Product Director. No Test site workflow, hosted database
operation, deployment command, paid evaluation or new permission grant was run.


## Fix round 1 — review 7344838102

Read the latest Reviewer comment and verified its author is FATTY-BAMBA. Items
1–3 are fixed together in one push; the optional identity-instance change was
not included.

1. Serializable assistant tools retry only P2034, at most three attempts. Every
   attempt opens a new transaction, checks the member again, and creates new step
   reads. Quote status keeps 20 seconds; category-price history keeps 15 seconds.
   Non-P2034 errors and the third failure propagate unchanged.
2. A rejected request read is evicted; existing waiters receive its same error.
   The next caller loads again, and successful rows remain shared. Both quote
   repository retry loops now recover from an injected P2034 inside the shared
   quote-project read.
3. The joined workspace projection throws on unsupported where keys before SQL.
   Tests include stage, AND, assignments and businessKey, even with undefined values.

Verification: 23 focused tests passed, followed by `npm run check`: **248 files /
2,234 tests, zero skipped**, formatting/design/lint/typecheck, production build,
five counter regressions and all eight exact budgets. The first full-check attempt
caught a strict indexed-access type error in a new test; corrected before the
passing rerun. Existing prisma.config.ts lint warning only. The unchanged free
replays are included. Normal-path trips remain **27 / 9 / 38 / 32 / 12 / 84 / 23 / 144**.
No existing assertions, budgets, instructions, tool output or answer checks changed.

The real quote-status and history tool regressions compare the result after one
serialization failure with the result without failure, assert member reads in
both transactions, verify the 20/15-second timeouts, and assert three failures
propagate the original error after exactly three fresh member reads. Unit tests
also prove fresh per-attempt read maps and no retry for P2002/P2028.

Final CI for this single push is recorded in the Builder PR comment. Hosted
acceptance remains waiting for the Product Director. No paid evaluation, hosted
work or Test site workflow. No migration or permission changes.
