# Request timing

Request timing measures existing server work. It does not optimize it, change query boundaries, or store timing rows in the database.

## Enable and read

`STRIDEBRAIN_REQUEST_TIMING=on` enables timing. The exact value `on` is required; absent, `off`, `true`, and every other value disable it. The default is off, including in production. Restart the local server after changing it. Only the Product Director changes this setting on a hosted project. Agents do not deploy or change hosted settings.

When enabled, each instrumented page, server action or API request writes one JSON `REQUEST_TIMING` line through Next.js `after()`. Filter server logs by that event. A server action and its same-request render share a collector. Separate HTTP requests, such as the quote comparison read after saving, have separate lines. No new response header is added to ordinary pages or actions.

Example shape (illustrative timings, not measurements):

```json
{"event":"REQUEST_TIMING","requestId":"a404d6f7-88ee-46b2-9863-3eb932166279","route":"/[locale]/projects/[projectKey]/quote","kind":"page","phases":[{"name":"identity","startMs":0.2,"durationMs":8.1},{"name":"connection","startMs":0.6,"durationMs":1.2},{"name":"unit","startMs":1.9,"durationMs":5.8,"statements":1,"transaction":false}],"totalMs":30.4,"afterMs":0}
```

`requestId` is an opaque random diagnostic correlation id, not a person or session id. `route` comes only from the static pattern allowlist; it never contains a concrete path, language, record key or query string. `kind` is `page`, `action` or `route`. Shared actions match the existing proxy page-path header against the static pattern allowlist; only the matched pattern reaches the collector, never the path or query. A missing or unmatched header falls back to the action’s fixed pattern.

## Reading the spans

Every phase has `name`, `startMs` relative to the first instrumented server entry, and `durationMs`. Durations use the monotonic performance clock. They are inclusive elapsed times: spans can nest and overlap. **Never sum span durations.** Parallel units overlap, and identity can contain database connection and unit spans.

- `identity`: resolving the signed-in firm, role and assignments. The existing React identity cache still determines when this work runs.
- `connection`: waiting to acquire a PostgreSQL pool connection. It is observed at the driver boundary, once for each acquisition, including an autocommit acquisition. It includes cold pool acquisition when that happens in the request.
- `unit`: an existing database unit. `statements` counts actual wire commands, not ORM calls. Explicit transactions carry `transaction: true`, from BEGIN through COMMIT or ROLLBACK, including BEGIN, setup commands and the terminal command. Each autocommit statement is its own `transaction: false` unit with `statements: 1`.
- `model`: each AI provider method invocation, including its response body read and validation. Nothing from the provider request or reply enters the collector. The local trip test uses the existing synthetic provider interception; it sends no paid requests.
- `after`: existing work scheduled after the response (assistant timing write and real sign-in mail scheduling). Nested connection and unit spans remain visible and their statements still count.

`totalMs` is a top-level field, never a phase. It ends at the response/render completion boundary when Next releases its `after()` callbacks; it does not wait for their work. Every request-time span ends within it. `afterMs` is the elapsed tail from that boundary through the last after-work span, or zero when there is none. After spans, and spans nested inside them, are exempt from the `totalMs` bound. The single log line is emitted after registered after-work settles.

This is application-server timing, not browser network timing or an entire platform cold-start measurement. It starts at the first instrumented application entry, so time before entry is not attributed to a phase. Gaps between spans include application/rendering work. Concurrent requests remain separate.

## Probes

With the switch off, both routes return 404 without resolving identity or creating a collector. Missing paths under `/api/diagnostics/` use the same empty 404 for GET, HEAD, OPTIONS, POST, PUT, PATCH and DELETE, regardless of the switch. These catch-all responses have no body, Content-Type, Server-Timing or Cache-Control; they never resolve identity, query the database or create a timing collector. This is limited to the diagnostics namespace, per owner clarification 7473560811. Other missing-path responses are unchanged.

- `GET /api/diagnostics/ping`: 204 with `Server-Timing: total;dur=...`. It does not resolve identity or query the database.
- `GET /api/diagnostics/request`: uses the same runtime identity resolution as a page. Only a server-resolved `ORGANIZATION_ADMIN` receives 200. Signed-out people, project managers, finance and Viewers receive the same empty 404, without diagnostic headers or probe reads. The browser supplies only its existing session cookie.

The owner probe runs `SELECT 1` inside a firm read unit twice, named `unit-empty` and `unit-second`. These labels surround the ordinary connection and unit spans; the second acquisition shows a warmed pool. The response is a snapshot of the timing fields, with `Cache-Control: no-store` and `Server-Timing`. It contains no business row. The response/header total is measured just before constructing the response; the later log includes response completion. The normal identity/catalog reads still happen, exactly as on a page.

## Lifetime and privacy

The collector accepts only static route patterns, phase names, request kind, command counts, a transaction boolean and elapsed milliseconds. It never accepts RuntimeContext, SQL, query parameters, form values, model content or business records. No firm, person, job or client id or name, email, actual path, query string, question or answer is logged. The driver inspects only the first command keyword to identify transaction boundaries; SQL text and parameters are neither retained nor returned.

React rendering, actions and API bundles can share a process and database pool. A process-shared AsyncLocalStorage object and a weak map keyed by the request-owned headers object connect their work to the same request collector. They are not a row cache or an id-keyed request history. Child server components use that same request key when they render outside the page function's async scope. After logging, the key is deleted and the phase and pending-work arrays are cleared. Driver wrappers are removed when the acquired connection is released.

Off mode bypasses request headers lookup, collector creation and timing after-callback registration. The original adapter construction remains in use; there is no query or response/header change for timing. No per-feature data-mode branch was added.

## Adding a server entry point

Wrap a new page, server action or route handler with `withRequestTiming` and a literal route pattern from `request-timing-routes.ts`. Keep the wrapper outside its existing body so off mode calls the same body directly. New after-response work uses `timedAfter`; new model provider calls use `timePhase("model", ...)`. Do not pass business input, SQL or provider content to these helpers. A new database adapter must preserve the existing driver observation boundary or extend the trip-parity tests before shipping.

## Local verification

`npm run check` runs the existing off-mode trip gate unchanged, then `npm run test:request-timing` against a disposable local database and production build. The timing gate verifies all ten unchanged budgets, one event per HTTP request, the complete output field allowlist, span bounds, two synthetic model calls, after-work capture, and that unit statement counts sum to each flow's wire trip count. Real-HTTP checks compare each off/denied probe with two distinct missing paths, including nested paths, for signed-out, owner, project-manager, finance and Viewer sessions. Status, Content-Type, Server-Timing, Cache-Control and complete body are compared without normalization. All seven catch-all methods are checked with the switch both off and on, including absence of database commands and timing records. Enabled ping remains 204 and the enabled owner request remains 200.

The 20-sample local measurements, environment and limitations are in `foundry/tasks/SB-094/verification.md`. Local timings are not predictions of hosted latency. Hosted acceptance remains waiting for the Product Director.
