# Verification — stopped at the timing gate

Base: ec2dfb5010cbaf92c09639fe9949406bfcd826ea. Read issue #87 and verified the
actual repository-owner authorship of comments 7317164293 and 7318224012.
Schema recount: 53 application tables, 46 with organizationId; Organization,
five Auth tables and SignInCounter have none. Prisma's migration table is additional.

Provisional, awaiting Product Director confirmation: issue defaults (two logins,
operation-local transactions, row-level security, environment-selected firms) and
the narrowly scoped SECURITY DEFINER session check from comment 7318224012.

Known limit retained as instructed: SOURCE_LOCKS uses table-wide SHARE locks, so
one firm's internal review can block other firms' writes. Separate follow-up is
needed before a second real firm.

Delivery remains incomplete. See the completed checks and explicit pending coverage below.
No paid evaluation or hosted changes. PR must remain draft for Product Director testing.

## Delivery step 1

Extended the existing Northern synthetic firm with a second job, quotes, quote items
and a saved comparison generated through the deterministic comparison use case.
The catalogue regression fails on all 53 application tables before RLS is introduced;
the second-firm fixture test passes. The SQL-only test template has no Prisma migration
metadata table; the real migrate-deploy CI database includes it.


## Delivery step 2 and stop condition

Built the group-role/RLS migration, separate runtime clients, explicit trusted-context composition roots and the boolean row-locking session function. All 53 application tables have forced RLS; the migration also covers the Prisma metadata table when present. The business role has ordinary CRUD only; no Auth-table grant, TRUNCATE or MAINTAIN was added. SignInCounter uses the identity role for sign-in and invitation limits. Audit inserts on the identity connection use createMany to avoid requiring SELECT/RETURNING rights.

The function is owned by the migration principal. Locally that principal is a superuser and can read the three tables under FORCE RLS. A test changes ownership to a principal without the required access and proves false (fail closed), then restores ownership. Actual hosted owner/pooler behavior is unverified. SOURCE_LOCKS is unchanged.

The production client guard rejects privileged/mixed runtime logins. Test fixture setup keeps an owner connection; actual production composition roots and the HTTP child use separate restricted app/identity logins. Existing internal-review assertions are retained; its audit-count helper now scopes the reset count to Horizon because the second firm has its own saved-comparison audit. Older populated-upgrade tests install the independent isolation/identity prerequisites before calling today's services. Better Auth's schema metadata inspection is preserved by the identity wrapper.

### Verified locally

- Initial catalogue test failed before the barrier; second-firm fixture passed.
- Unfiltered delegate, raw SQL, callback and batch queries carry the firm; 40 interleaved transactions remain isolated.
- Catalogue-derived reads cover all 46 firm tables, with no foreign rows and no rows without a firm. Schema changes, trigger disable, owner role escalation and reads with row_security=off are refused.
- Function truth cases, app Auth-table denial, identity/ordinary PUBLIC-only caller execution denial, later-delete blocking, unchanged SOURCE_LOCKS with existing grants, fail-closed owner and executable-definer catalogue negative control pass.
- `npm run check`: **231 files, 2,180 tests passed, zero skipped**, plus format, design-token, lint, typecheck and production build. Existing unrelated prisma.config.ts lint warning remains; zero lint errors. Node 24.22.3, local PostgreSQL, VITEST_MAX_WORKERS=2. No assertion, retry or timeout was weakened.
- Local production server starts with sign-in mode both, the two restricted connections and Better Auth schema inspection. Full HTTP tests include owner/Viewer and missing/foreign-job routes in both languages.

### Timing: STOP required by issue item 7

Measured on the same Mac and the same retained disposable local database. Before is main ec2dfb5; after is this partial step-2 implementation. Both use production Next builds, the same routes, actor, scripted provider and measurement script. No concurrent check/build ran during the after samples. Each flow has five warm-ups and 20 measured samples. Median is the mean of the two middle samples; p95 is nearest-rank sample 19 of 20. Raw samples are in evidence/timing-before.json and timing-after.json. The before median was calculated from those same recorded raw samples using this definition.

Pages measure loopback HTTP response completion. Assistant measures the Home server-action response with Playwright, a deterministic intercepted provider and no external request. It excludes paid-provider latency. The retained database received the new migration and two restricted logins; no replacement fixture database was used. Local session rows and usage records accumulate during these synthetic runs.

| Flow | Before median ms | After median ms | Change | Before p95 ms | After p95 ms |
|---|---:|---:|---:|---:|---:|
| Home | 38.72 | 52.25 | +34.9% | 45.50 | 62.61 |
| Projects | 14.17 | 21.20 | +49.6% | 16.72 | 23.64 |
| Job | 25.92 | 40.11 | +54.7% | 27.99 | 46.96 |
| Quote | 31.89 | 36.56 | +14.6% | 34.88 | 57.06 |
| People | 11.64 | 17.45 | +49.9% | 13.79 | 20.58 |
| Assistant turn (scripted provider, no external request) | 94.52 | 124.75 | +32.0% | 101.99 | 132.30 |

Home, Projects, Job and People exceed the 20% page-median limit. Implementation stopped here, before data-mode and saved-result steps. The transaction wrapper adds database round trips, but the measurements do not isolate the contribution of each component. No attempt was made to weaken the gate or optimize past this required stop without a decision.

### Not completed or verified

- TENANT_PRIVATE environment/classification gates, seed/reload/evaluation protection, shell notice and saved-comparison access tightening: **not implemented yet**.
- Complete item-6 foreign insert/update coverage for all tables, every port and request parity, the full screen/search/suggestion sweep: **not complete**.
- Real internal-review confirmation ordering through the existing checkpoints using the restricted identity deletion (the direct function transaction ordering passes); explicit anon/authenticated execution checks on a Supabase-shaped local setup: **not complete**.
- Actual prisma migrate-deploy path/metadata table in this turn, operator psql login script, real provider sign-in, hosted pooler, Supabase API/security checks, and hosted acceptance: **not verified**.
- CI for the newly pushed implementation: pending at report time.

Draft PR #89 is not ready for hosted acceptance or merge. Provisional decisions remain awaiting the Product Director. No paid evaluation and no hosted changes. Stopping and reporting under the issue's mandatory timing rule.
