# Build contract

1. Add the 0/1/3/10 compared-open-job count test and record its failure on main.
2. Add a batched reader using shared single-job checks, with per-role, source/related-type/permission fingerprint and failure-isolation tests.
3. Switch Home without changing its decision order; prove before/after output equality for each sample role on the same multi-comparison seed. Set the Home budget from ten compared jobs, fixed across all four counts and no more than 30.

Reads stay in the existing Home read unit and reuse request-scoped records. No comparison is run or economics recalculated while loading Home. Latest ids, results, current contexts and economics are batched. Per-job malformed/unreadable failures must not blank Home; a batch-read failure marks decisions unavailable. No authorization, financial visibility, notices or hints may change.

One draft PR. Ask in its thread and stop for any missing product decision. Hosted acceptance remains with the Product Director.
