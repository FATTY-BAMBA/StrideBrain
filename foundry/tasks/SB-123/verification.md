# SB-123 verification

## Local checks

`npm run check` passed on Node 24 with local PostgreSQL. All 2,546 tests in 289 files, the production build and ten trip and timing budgets passed. Lint retained the existing Prisma configuration warning. Two earlier runs hit a database counter timeout and lost synthetic sign-ins across an extended clock gap. The final check ran with idle sleep inhibited and unchanged tests and budgets.

- PostgreSQL applied the migration twice to reordered, edited print-shop and industrial-print templates. The first pass added both fields after the moved delivery method and raised each revision once. The second changed nothing. Existing labels, required and hidden flags, order values and frozen snapshots were preserved.
- A delivered order with a pre-migration snapshot displayed two empty values. It rejected an invalid invoice choice, saved 已收款 and 已開, and kept both starter labels after an owner rename and hide. A newly created order used the updated Settings. Finished interior projects remain unchanged.
- Assigned print staff saved a deposit and issued invoice. Cross-company and Viewer writes were denied. Both starters reject unknown choices. The new fields stay out of assistant drafts and facts, list rows, list search and production tickets.
- Local Chromium checked empty new and edit selects, mobile widths, order facts, ticket exclusions and an English edit followed by a reload. Screenshots use only synthetic data. New fixtures include CG-ORDER-001 (deposit, issued), 005 (unpaid, not issued) and 006 (paid, issued). Reloading preserves existing records, so reused orders can differ.

## Screenshots

| Screen | English | 繁中 |
| --- | --- | --- |
| New order | [1440px](screenshots/en-new-1440.png) · [390px](screenshots/en-new-390.png) | [1440px](screenshots/zh-TW-new-1440.png) · [390px](screenshots/zh-TW-new-390.png) |
| Order | [1440px](screenshots/en-order-1440.png) · [390px](screenshots/en-order-390.png) | [1440px](screenshots/zh-TW-order-1440.png) · [390px](screenshots/zh-TW-order-390.png) |

## Pending

Hosted acceptance awaits the Product Director. No hosted actions or paid evaluation. Settings persistence and staff permissions were exercised through the application services and database.
