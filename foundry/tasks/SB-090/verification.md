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
