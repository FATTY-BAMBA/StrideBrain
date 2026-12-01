# Verification — in progress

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

Not yet verified: implementation, full checks, CI, timings and hosted acceptance.
No paid evaluation or hosted changes. PR must remain draft for Product Director testing.

## Delivery step 1

Extended the existing Northern synthetic firm with a second job, quotes, quote items
and a saved comparison generated through the deterministic comparison use case.
The catalogue regression fails on all 53 application tables before RLS is introduced;
the second-firm fixture test passes. The SQL-only test template has no Prisma migration
metadata table; the real migrate-deploy CI database includes it.
