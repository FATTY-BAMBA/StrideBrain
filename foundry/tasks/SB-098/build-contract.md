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

Owner-authored Reviewer comment 7481173236 on PR #99 is the full clarification contract alongside issue #98. Keep generated/editable reference and required client controls. Print name defaults to Item and is editable. Print omits design type/city/scope controls, stores the internal print-order type, has nullable area/city, uses uncategorized quote sections and starts in DISCOVERY. Interior creation stays QUOTE_REVIEW. Hidden print fields skip validation while retaining both their stored values and the owner’s required setting. Item cannot be hidden or made optional. Finished records retain saved presentation.

## Confirmed Settings decision

Owner-authored Reviewer comment [7482348108](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7482348108) confirms locked fields. Interior name, type, area, city and scopes may be renamed or reordered, but never hidden or made optional. District remains adjustable. Print locks only Item. Settings shows a lock and 「此欄位為系統必要，可改名稱與順序」, with the forbidden controls disabled; the server independently rejects those changes.

## Implementation boundaries

Templates are persisted on Organization, with an interior default for existing/new firms and an explicit print starter in provisioning data. This issue adds no firm-creation UI. Project stores bounded field values and freezes template presentation on finishing. Settings edits stable labels/order/visibility/required flags; it cannot create fields or change types, comparison authority, or stored stage keys.

Print uses existing document calculations and issue rules, with uncategorized sections and no area/comparison prerequisite. No pricing calculation changes. Hidden field values stay stored but are absent from forms, display, search and assistant sources. Reads and writes use fresh membership and tenant-scoped access; writes audit actor, timestamp, input hash and idempotency.

## Fix round 1 contract

Reviewer comment 7485726085 adds the print owner and staff to the existing preview handoff, grouped by firm, with exact server-owned membership/person/firm checks. It introduces a non-editable `assistant` field policy: delivery method and notes remain visible/searchable but never enter assistant field facts or draft context. Other fields retain their existing disclosure behavior; free-text email addresses are redacted. Frozen presentation snapshots are not rewritten. Hide/unhide retains the owner's required setting.
