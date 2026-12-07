# Build contract

Delivery order:
1. Request-scoped collector and one after-response log; strict allowed-field tests. Inclusive spans may overlap and must never be summed. totalMs is not a phase. Request spans fit within totalMs; after work has after spans and afterMs in the same record.
2. Ping and owner-only request probes, with role tests. Off and denied probes are non-disclosing 404s. The owner comes only from RuntimeContext; probe work is SELECT 1 through the existing firm read unit.
3. Exact-on opt-in switch and off-equals-main evidence. No added SQL or changed budgets. Explicit units count every command including BEGIN/setup/COMMIT/ROLLBACK; autocommit commands are one-statement units. After-work units count too.
4. REQUEST_TIMING.md and 20 local samples each for Home, Projects, Job, Quote and People, plus all counter-flow parity checks.

Records contain only event, generated request ID, static route pattern, request kind, fixed phase names, starts/durations/counts and transaction booleans. No request path/query, cookies, record identifiers, names, model content, SQL or arguments enter the collector. No storage or cross-request timing retention. Logs are emitted once in after(); hosted switch activation belongs only to the Product Director.

No existing assertion or trip budget may be changed. No paid evaluation, hosted changes, migrations or grants. Keep one draft PR pending Product Director hosted acceptance. Ask on the PR and stop if another product decision is missing.

Fix round 1, owner clarification 7473560811: all missing paths under `/api/diagnostics/` return the same empty 404 as off/denied probes, for all seven Next route-handler methods, regardless of the timing switch. No identity, database or timing work in the catch-all. No change outside this namespace. Real HTTP must compare status, Content-Type, Server-Timing, Cache-Control and full body against two missing paths for the off/signed-out/manager/finance/Viewer cases. One push; no paid evaluation or hosted work.
