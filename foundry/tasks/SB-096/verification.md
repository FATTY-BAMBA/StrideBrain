# Verification

## Decision and delivery

Read AGENTS.md and issue #96 from GitHub. Started from main `4bac48a`; one draft PR, #97. Owner-authored Reviewer comment [7474750110](https://github.com/FATTY-BAMBA/StrideBrain/pull/97#issuecomment-7474750110) confirms option 1. Rejected snapshots/unreadable sources stay null, per-job exceptions stay UNAVAILABLE, and a whole-read failure uses Home’s outer catch.

Delivery commits:

1. `9601537`: failing count test against unchanged main application code. Measured wire statements for the Home application read: 0 / 1 / 3 / 10 compared jobs → 22 / 44 / 88 / 242. The constant-count assertion failed as required.
2. `311b17b`: batch reader and shared scalar checks; 16 targeted reader/freshness tests passed before switching Home.
3. Home integration, same-output rendering and the real HTTP budget matrix completed in the final delivery commit.

## Local results

- Home application reads now measure 24 / 24 / 24 / 24 wire statements at 0 / 1 / 3 / 10 compared open jobs, including transaction setup/commit. These counts exclude the HTTP sign-in/identity reads.
- 124 Home tests passed in the focused run.
- Same seed, scalar versus batch: identical DTOs and rendered Home markup for owner, project manager, finance and Viewer in en and zh-TW. Cases include unchanged results, rejected envelopes, unreadable referenced jobs, isolated malformed-job errors and whole-read failure. Existing Home assertions were not changed.
- Fingerprint checks retain same-member freshness, another-member rejection, changed job records and related types. Additional quote-version and malformed-reference checks are included in the full run.
- No comparison/preparation/economics writes while loading Home; existing no-write tests pass.
- Final `npm run check` passed: formatting, design tokens, lint, typecheck, 261 Vitest files / 2,313 tests, production build, database-trip checks, request-timing spans/cardinality and diagnostic-response checks.
- Real HTTP Home requests: **29 / 29 / 29 / 29 statements** for 0 / 1 / 3 / 10 compared open jobs. Verified with request timing both off and on (five warmups and three measured samples per case). The Home budget is 29, set from the ten-job case, below the issue’s ceiling of 30. The empty-case budget rises from 27 to 29 because all three set reads also handle empty results; per-job growth is removed.
- Every other HTTP budget is unchanged: Projects 17, closed-job list 10, search 17, Job 38, Quote 32, People 12, Assistant 84, stage change/render 31, quote save/render 144.
- Quote-version and malformed-reference checks passed in the full run. Rejected malformed envelopes stay null; malformed typed reference lists throw only for their job and do not poison the batch.
- The first full-check attempt reached 2,313 passing tests and a successful build, then exposed a generated-column insert in the new HTTP fixture. Corrected that fixture, passed the focused HTTP budgets, then reran the entire `npm run check` successfully.
- CI outcome is recorded in the final Builder comment on PR #97.

## Not verified

Hosted acceptance remains waiting for the Product Director. No hosted work and no paid evaluation. Local measurements do not claim a hosted latency improvement. PR remains draft.
