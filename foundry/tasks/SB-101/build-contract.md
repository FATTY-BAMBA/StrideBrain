# Build contract

## Agreed behavior

- Preserve every finalized version row and its audit; storage removal is owner-only. Upload completion requires server-verified object path and size. Browser uploads directly to private Supabase Storage; server-only storage credentials; signed downloads at most ten minutes.
- Tenant/assignment/role checks precede signed URLs and every mutation. TUS above 6 MB, progress/cancel/resume, 500 MB production and 50 MB test-site limits. Synthetic seed files under 1 MB.
- HTTPS links are never fetched by the server and always carry the external-content warning.
- Owner and assigned project manager can approve; Finance and Viewer cannot. Exactly one approved version per order, atomic audit, explicit reason to unapprove; new versions never replace approval implicitly.
- Production entry requires approval; ticket contains only allowed order fields, client name and approved-version metadata. No financial/contact/billing details. Phone/tablet and one-page A4 print layout.
- Both printing starters use data-driven approval labels. Industrial-print fields/stages/assistant disclosure follow addition 7506714761; no third seed firm.
- Print-only order cleanup, template-aware stage wording, first section titled from item, and Home's accepted-quote/no-artwork next step follow addition 7506161611.

## Delivery order after decisions

1. Schema/migration, version and approval invariants, synthetic fixtures and verification.
2. Pure domain rules and authorization; storage port and private Supabase adapter.
3. Tenant-scoped repository and audited/idempotent use cases; approval/stage concurrency.
4. Bilingual upload/version/order/ticket experience, starter data and quote speed changes.
5. Denial, interruption/resume, privacy and template regression tests; local screenshots/A4 evidence; full check and CI. Record any database-trip change with its reason.

## Accepted authorization/lifecycle decisions

Owner-authored PR comment 7508318988 accepts owner and assigned project manager uploads/links/version recording; Finance and Viewer read/download only. Owner removal requires explicit unapproval with a reason first. Unapproval during production leaves the stage unchanged and immediately blocks ticket/order/list, with the approval action on Home. The confirmation warns using template production words. No fix round used.

## Fix round 1 — object keys and download names

Owner-authored PR comment 7517088148 requires new object keys to use `org/<org>/orders/<project>/<versionId>/file<.ext>`, retaining the original extension only when it matches `^\.[A-Za-z0-9]{1,10}$`. The original filename stays in version metadata and is passed to the ten-minute signed-download option. Existing version rows and object paths are not rewritten.
