# Build contract

1. Add the 0/1/3/10 compared-open-job count test and record its failure on main.
2. Add a batched reader using shared single-job checks, with per-role, source/related-type/permission fingerprint and failure-isolation tests.
3. Switch Home without changing its decision order; prove before/after output equality for each sample role on the same multi-comparison seed. Set the Home budget from ten compared jobs, fixed across all four counts and no more than 30.

Reads stay in the existing Home read unit and reuse request-scoped records. No comparison is run or economics recalculated while loading Home. Latest ids, results, current contexts and economics are batched. Per-job malformed/unreadable failures must not blank Home; a batch-read failure marks decisions unavailable. No authorization, financial visibility, notices or hints may change.

One draft PR. Ask in its thread and stop for any missing product decision. Hosted acceptance remains with the Product Director.

## Confirmed failure behavior

Owner-authored Reviewer comment [7474750110](https://github.com/FATTY-BAMBA/StrideBrain/pull/97#issuecomment-7474750110), 7 December 2026, confirms option 1: rejected snapshot envelopes and unreadable referenced jobs remain null; per-job exceptions remain UNAVAILABLE; whole-read failures keep the existing outer catch. The same-output test covers these cases for each sample role, in both languages. No provisional decision remains.

## Implementation

The request-local batch adapter performs three set reads: latest comparison/economics snapshots and claim identity metadata; current profile fingerprint inputs; referenced-job access metadata. It passes these to the same ordered Home checks and saved-result validators as the single-job path. Home reuses the project list it already holds. The adapter runs within the existing firm read unit; it creates no connection or cross-request cache. The current-profile read shares the existing profile mapper and fingerprint function, omitting only evidence/documents that are not hashed. No ranking or economics calculation runs on Home.
