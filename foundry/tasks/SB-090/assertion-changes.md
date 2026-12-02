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
