# Build contract

Delivery sequence:
1. Second synthetic firm and failing cross-firm tests.
2. Restricted application/identity roles, forced row policies, firm-bound client,
   and transaction-local session-is-live function.
3. Environment/classification boundary and seed/reload/evaluation guards.
4. Saved comparison access checks.
5. Before/after median and p95 timing, architecture and operator documents.

Every operation names its firm from RuntimeContext, transaction-local. No model or
external network wait occurs within a transaction. Identity uses a separate login.

Reviewer 7318224012 authorizes one SECURITY DEFINER boolean session check, invoked
inside the existing business transaction after SOURCE_LOCKS. The function reads
its firm from the transaction setting and locks only the relevant session, user
and identity-link rows. No direct app privileges on sign-in tables. No two-connection
lock, no precheck substitute, no widening grants to satisfy SOURCE_LOCKS. Stop and
report if these constraints cannot be met.

Reviewer 7319689323 (fix round 1) revises the provisional timing gate: each of the
six flows must be within max(20% of main median, 5 ms) of its main median. Record
database round trips for main, f568e4f and the new head. First tighten grants,
add the exact privilege-set test, init-plan policy expressions, read-only loader
units, and reusable lazy operations with catch/finally. Existing explicit
transactions and writes stay outside units. No broader grants; stop if needed.
This timing decision remains provisional, awaiting the Product Director.

Reviewer 7323285069 (fix round 2) supersedes the earlier timing limits. Measure
main, 60db2d4 and this round once; stop only if a flow is slower than 60db2d4,
or an issue security gate trips. Remaining cost is provisionally accepted after
this round, awaiting Product Director confirmation. Report every transaction
and its trips. Home's open-desk reads use one application read port; closed
lessons retain their own transaction. Shell reads may share with independent
failure recovery. Existing isolation/timeout transactions never join a unit.

Reviewer 7324041658 lifts the stop; this continuation is not a fix round. Finish
the delivery sequence with one final timing table, without stopping on timing.
Security gates remain in force. The existing shell/account grouping is explicitly
left for final review. Timing acceptance remains provisional before merge.

Reviewer 7328570826 (fix round 3) requests only: restore identity/lists context
resolution and layout-only account reads, removing the combined loader/retries;
make every addressed port-sweep target an owner-verified existing second-firm row,
including quote receipt and review proposal/action/receipt. No timing rerun, paid
evaluation or hosted work. Prior timing acceptance remains provisional.
