# Duplicate and per-row read audit

Scope: page composition, project/workspace, Home, quote draft/issue, People,
clients, price list, comparison/economics/evidence and assistant read adapters.

| Finding | Disposition / reason |
|---|---|
| Identity six reads; shell repeats member/person/firm | Replaced with one identity snapshot and shell sidecar. Real sign-in library reads remain and are counted. |
| Catalog repeats firm area and related job-type rows | Identity supplies area; one joined catalog read; canonical order/revision preserved. |
| Quote/Settings reread catalog | Read-only loaders use the current request catalog. Writers retain fresh catalog checks inside their transaction. |
| Job layout/policy/address reread member and project in separate units | Fresh identity proves member; request-local common project read serves these consumers. |
| Workspace project relations are separate statements | One joined projection, exact all-fixture equivalence tested. |
| Draft and issue readers repeat job, client and saved quote | Request-local shared promises; independent loaders and their isolation remain. Writers and a new request do not share them. |
| Home availability repeats member and firm | Render-local settings shared with Home; actual AI calls do not use render authority. |
| Closed-job lessons: seven reads per job | Batch selects each latest quote/actual in SQL, then reads their lines/evidence/conflicts together in the existing RepeatableRead unit. One and three jobs use the same count. |
| Home current saved comparisons: one strict saved-result pipeline per compared active job | Remains. Each checks that job's viewer permission and current source fingerprint, including evidence visibility. This is distinct from closed-job lessons; no ranking is replayed. Combining these authorization/freshness pipelines is deferred rather than changing their semantics in the count reduction. |
| Quote issue: source access per distinct recorded category/basis; conflict lookup per conflict | Remains. This same path is used under the issuing transaction; its fresh financial source/conflict rechecks are protected by the issue's writing gate. Existing identical source requests are already cached within that session. |
| Evidence panel ownership and then subject values | Remains. The first batch authorizes ownership before financial values are selected. It is bounded by subject types, not one query per evidence row. |
| Internal review groups evidence subjects; rereads actor/project and locks | Remains unchanged by explicit issue scope/security gate. Subject reads are grouped by type. |
| Quote save creates each section/line | Writes, not a per-row read. Retains serializable save, audit and idempotency. |
| Real identity invitation acceptance loops through eligible memberships | Writing/sign-in flow, not page-loader N+1; left unchanged by the sign-in gate. |
| People list reads member/person/assignments and projects | Bulk relations, no per-person query loop. The current member appearing in the list is list data, not a second authorization preflight. People mutations keep fresh checks. |
| Client/job lists and price list/history | Bulk queries/SQL, no per-displayed-row database loop. Price-list preferred-unit and unfiltered queries remain distinct searches, not duplicate records fetched for the same filter. |
| Comparison/economics observation maps | In-memory grouping over bulk reads, not per-row database calls. |
| Assistant preflights/reservations/tools | Fresh membership and firm/project rows belong to one initial read, tool, reservation or answer-authorization step. The reservation lock and membership recheck stay inside its transaction; no model call runs while it is held. Quote/history retain Serializable, Home/price retain RepeatableRead. Empty canSend checks open no unit. The final question-identity guard retains its original position and own fresh check. |
| Assistant timing member preflight and upsert | The member recheck and timing upsert now share one writing transaction. Timing data, idempotency and authorization are unchanged. |
| Quote issue line descriptions repeat the saved version item read | Read-only sessions take descriptions from the same raw saved-version rows; writers still load their own rows. |

Fix round 1: rejected promises are evicted from each scope; resolved rows stay.
Serializable assistant tool retries create fresh transactions/member snapshots/read
scopes, up to three attempts on P2034 only. History retains its original 15-second
timeout; quote status retains 20 seconds. The joined workspace reader rejects
unknown filter keys so future repository predicates cannot be silently dropped.
