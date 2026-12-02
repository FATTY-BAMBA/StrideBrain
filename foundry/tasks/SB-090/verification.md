# Verification — step 1 complete; clarification before step 2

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
Full local check and CI for this prerequisite commit: pending.
