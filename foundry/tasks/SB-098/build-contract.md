# Build contract

Follow AGENTS.md delivery order after clarifying the intake contract:

1. Forward migration, interior-template backfill, tenant constraints/RLS, print-shop fixture and verification SQL.
2. Pure template/field validation and finished-label rules with tests.
3. Tenant-scoped repository ports and Prisma adapters.
4. Authorized/audited/idempotent application changes.
5. Template-driven intake, pasted-message draft, lists/filters, Home, job page, quote draft, assistant and bilingual Settings.
6. Role/cross-firm denial tests, unchanged interior assertions, local UI verification and `npm run check`; record any trip-budget changes with reasons.

Keep one draft PR. Do not guess missing product decisions. No hosted deployment, migration, seed or settings changes. Hosted acceptance waits for the Product Director.

## Decisions needed

- How the print fields replace or coexist with today's required name, job type, city, scopes and client fields, and what category choices print quote sections use.
- Whether a new print order starts in Inquiry or retains today's Quote stage.
- Whether hidden fields are exempt from required validation, and whether hiding retains existing values.
