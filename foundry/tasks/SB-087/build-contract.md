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
report if these constraints cannot be met or a page median increases over 20%.
