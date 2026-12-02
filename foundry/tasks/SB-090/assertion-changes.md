# Assertion changes

Owner clarification 7335960536 permits exact structural updates with the removed
read. No output, authorization, isolation, lock, audit or idempotency assertion changes.

| File / test | Before | After | Scope item |
|---|---|---|---|
| tests/runtime-context/server-context.test.ts / layout account loader (renamed) | 2 units; account read 1 | 1 unit; account read 0; same Member/Firm result | 4 |
| same / account failure leaves context available | inject failure in the separate account read | replaced by no-identity/no-reads; identity/context unchanged/no-account-read; plus two-firm Postgres names in identity-snapshot-postgres.test.ts | 4 |
| tests/repositories/prisma-demo-session-repository.test.ts / loads current organization-consistent grants and assignments | findUnique with tokenHash where clause | findUnique 0; one parameterized joined query; exact same tokenHash binding explicitly checked; grant/assignment results unchanged | 3 |
| tests/database-trips/budget.mjs / Home | 67 | 55 | 3–4 |
| tests/database-trips/budget.mjs / Projects | 27 | 15 | 3–4 |
| tests/database-trips/budget.mjs / Job | 86 | 74 | 3–4 |
| tests/database-trips/budget.mjs / Quote | 88 | 60 | 3–4 |
| tests/database-trips/budget.mjs / People | 30 | 18 | 3–4 |
| tests/database-trips/budget.mjs / Assistant | 175 | 169 | 3–4 |
| tests/database-trips/budget.mjs / Stage change and render | 53 | 35 | 3–4 |
| tests/database-trips/budget.mjs / Quote draft save and render | 296 | 212 | 3–4 |

Step 3 changes only the exact-budget assertions in `tests/database-trips/budget.mjs`:

| Test | Before | After | Scope item |
|---|---:|---:|---|
| Home | 55 | 49 | 4–6 |
| Projects | 15 | 9 | 4–6 |
| Job | 74 | 38 | 4–6 |
| Quote | 60 | 33 | 4–6 |
| People | 18 | 12 | 4–6 |
| Assistant | 169 | 163 | 4–6 |
| Stage change and render | 35 | 23 | 4–6 |
| Quote draft save and render | 212 | 146 | 4–6 |

Step 4: `tests/database-trips/budget.mjs` / Home changes **49 → 27** (scope 6–7: shared settings and batched closed-job lessons). No other existing assertion changes.

Step 5 changes only these exact-budget assertions in `tests/database-trips/budget.mjs`:

| Test | Before | After | Scope item |
|---|---:|---:|---|
| Quote | 33 | 32 | 6: shared saved quote line descriptions |
| Assistant | 163 | 84 | 6, 8: quote sharing and transaction-step authority |
| Quote draft save and render | 146 | 144 | 6: following renders share saved quote line descriptions |

All new step-boundary tests are additions; no existing assistant test, replay fixture,
instruction, tool result, answer check or security assertion was changed.

Fix round 1 (review 7344838102): no existing assertion or exact budget changed.
All failure-path and unsupported-filter assertions are additions.
