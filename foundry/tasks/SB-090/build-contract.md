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

## Reviewer clarification 7335960536 (provisional)

Awaiting Product Director confirmation. Exact structural counts may change only
alongside the read removed by the same scope item. Keep every output and security
assertion. List each changed assertion's file/test, old/new value and scope item.
Shell names live beside RuntimeContext, never on it; its result and keys remain
unchanged. Keep GetWorkspaceAccount and all three identity-id checks. No email is
selected for the shell. Both sign-in modes retain active-person and firm checks.
The CI counter prerequisite must be its own commit and pass CI before step 2.

## Fix round 1 — owner review 7344838102

Restore three-attempt, P2034-only retries for the assistant's Serializable tools,
with fresh transaction/member/read scope each attempt. Keep quote-status at 20 s
and history at 15 s. Evict rejected request reads while retaining resolved ones
and sharing the rejection with existing waiters. Reject every unsupported joined
workspace `where` key before querying. Add failure-path tests; preserve all eight
normal-path budgets, including Assistant 84. One push; no paid or hosted work.
