# Build contract

Follow AGENTS.md delivery order after clarifying the intake contract:

1. Forward migration, interior-template backfill, tenant constraints/RLS, print-shop fixture and verification SQL.
2. Pure template/field validation and finished-label rules with tests.
3. Tenant-scoped repository ports and Prisma adapters.
4. Authorized/audited/idempotent application changes.
5. Template-driven intake, pasted-message draft, lists/filters, Home, job page, quote draft, assistant and bilingual Settings.
6. Role/cross-firm denial tests, unchanged interior assertions, local UI verification and `npm run check`; record any trip-budget changes with reasons.

Keep one draft PR. Do not guess missing product decisions. No hosted deployment, migration, seed or settings changes. Hosted acceptance waits for the Product Director.

## Confirmed intake decisions

Owner-authored Reviewer comment 7481173236 on PR #99 is the full clarification contract alongside issue #98. Keep generated/editable reference and required client controls. Print name defaults to Item and is editable. Print omits design type/city/scope controls, stores the internal print-order type, has nullable area/city, uses uncategorized quote sections and starts in DISCOVERY. Interior creation stays QUOTE_REVIEW. Hidden print fields are not required; their stored values are retained. Item cannot be hidden or made optional. Finished records retain saved presentation.

## Remaining decision

The clarification says interior firms keep their existing required fields unchanged. Item 6 also allows owners to hide fields or make them optional, without explicitly limiting this to print fields. Confirm whether interior name, job type, area, city and scopes are locked against hiding/unrequiring (while labels/order remain editable), or whether those rules also become editable and need new missing-context behavior. Do not ship settings that appear to permit changes that intake ignores.
