# Build contract

Each delivery step ends with npm run check passing and explicit budgets updated:
1. Commit the external counter, main inventory and today's exact-count budget tests.
2. Identity (sample at most 2 reads, real at most 3) and shell duplicate reads.
3. Request-local permission decisions and one read per record, especially job/quote.
4. Fixed-count reads for Home closed-job lessons; audit other per-row reads.
5. Assistant tool/reservation authority checks inside each step's transaction.
6. Final counts, timings, duplicate/per-row inventory and Builder report.

Recount main first; targets are ceiling(main trips / 2). Count every database
statement, including transaction control and firm setup. Tests reject both higher
and lower counts. Show the counter failing on one deliberate added read, then revert.

Stop and ask if decisions are unclear. Stop if a security gate cannot hold: no
cross-request cache; authority refreshed each request; required write rechecks
remain; #87 grants/policies/functions untouched; missing/forbidden parity; sign-in,
UI and assistant contracts unchanged; independent loaders retain overlap; isolation
levels retained. No migration/index/column change without a decision.
