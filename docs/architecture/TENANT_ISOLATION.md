# Company data separation

Implemented for local review in #87. Hosted acceptance is waiting for the Product Director; keep the pull request in draft.

The application retains capability, assignment and organization filters. A second barrier uses PostgreSQL forced row-level security: business rows match the transaction-local `stridebrain.organization_id`; unset or empty settings expose no rows. The firm-bound Prisma factory accepts a trusted RuntimeContext, never a request field, and starts each operation, callback transaction or batch transaction by setting that firm locally. No transaction surrounds an external model or mail call.

Two independently authenticated logins belong to NOLOGIN group roles. `stridebrain_app` has business CRUD and no Auth table access; Organization is SELECT/UPDATE only. `stridebrain_identity` handles Better Auth and identity resolution: CRUD on the five Auth tables and SignInCounter; SELECT only on Organization, Person, capability grants and project assignments; SELECT plus invitationStatus/joinedAt/updatedAt column updates on Membership; SELECT/INSERT on IdentityLink; SELECT/INSERT/UPDATE on DemoSession; insert-only AuditEvent. No IdentityLink UPDATE was needed for the existing empty-update upsert. SignInCounter belongs to the identity role because both sign-in and invitation throttles need the same counter; invitation business reads/writes still use the application role. Migrations and fixtures continue to use the operator connection. Runtime factories reject owner, superuser, bypass-RLS and mixed app/identity role connections.

## Commit-time session check

`public.stridebrain_session_is_live(text,text,text)` is the sole SECURITY DEFINER function executable by the business group. It is owned by the principal applying the migration. It uses static, schema-qualified SQL, a fixed search path, the database clock and the transaction's firm setting. It returns only a boolean and holds SHARE row locks on the matched session, user and identity link until the calling business transaction ends. PUBLIC and the identity group have no execution privilege. The application has no direct privilege on any of the five Auth tables.

The ordinary local fixture principal is a superuser. A separate local migrate-deploy test uses a non-superuser owner with CREATEROLE and BYPASSRLS, matching the reviewed operator shape. A hosted migration principal must likewise be able to read them under forced RLS; this has not been tested on the hosted pooler. A principal without the required access makes the function return false rather than authorize. Do not widen runtime grants to solve an operator setup failure.

The pre-existing SOURCE_LOCKS remain unchanged. These SHARE table locks still block other firms' writes during review. The reviewer calls for a separate issue before a second real firm. No TRUNCATE or MAINTAIN privileges were added.

The reviewer’s function decision and the issue's defaults remain provisional, awaiting the Product Director before merge.

## Adding a table

Give private records organizationId and a compound id/organizationId key. Add forced RLS, matching USING and WITH CHECK policies, and explicit runtime grants in a forward migration. Never grant identity access to business data. Check views as security-invoker reads. Test unfiltered reads, foreign writes and the no-firm case as a restricted login, not the owner.

## Local tests

With the local database administration connection in DATABASE_URL, run `npx vitest run tests/tenant-isolation`. The harness creates isolated databases and ephemeral restricted logins; production composition roots use those logins, while fixture setup uses a separate test-only owner client. The same setup applies to `npm run check`. No hosted database is involved.

The test inventory and precise verification limits are recorded in foundry/tasks/SB-087/verification.md.


## Read units (fix round 1)

Pure loaders can share a single firm-bound read-only transaction. The first statement sets both the firm and transaction_read_only. Default transaction timeouts remain; nested transactions/units are refused and a caught database failure still invalidates the unit. Lazy operations support catch/finally and execute once. Provider/mail adapters refuse calls inside a unit. Pure nested loaders reuse it; this is never a request-wide or assistant-turn-wide transaction.

Existing explicit-transaction loaders remain outside: Quote draft/issue/history, price lists, Home closed-job economics and internal-review actions/checks. The job workspace's pure read finishes before its internal-review action read starts. See SB-087 verification for the exact boundaries and tests.

Reviewer 7324041658 lifts the timing stop. Remaining timing overhead is accepted provisionally for this issue; timing is recorded, not used as another implementation gate.


## Application read units (fix round 2)

The application depends on ReadUnitPort; the server composition root implements it with the firm read unit. Home groups all open-desk reads in one unit, then loads closed-job lessons in their existing independent RepeatableRead transaction. The job workspace groups pure reads and finishes before internal-review reads. Explicit isolation/timeout transactions never join.

Runtime-context resolution loads identity and firm lists only, with the lists in their own read unit. A catalog failure preserves identity without retrying. Only the layout loads the own-account display, in a separate unit; actions and route handlers do not read it. Nested pure reads reuse an existing same-firm unit.

The final timing series and transaction inventory remain in SB-087 verification, provisionally accepted. Reviewer 7328570826 requests the shell/account separation in this final round; Home and job grouping and ReadUnitPort remain unchanged.


## Environment and saved results

The startup configuration accepts only DEMO_SYNTHETIC outside production. Production requires TENANT_PRIVATE and real sign-in. Identity resolution and firm selection filter by the environment classification; a selected firm of the wrong classification yields no firm. A sample-person session never opens private mode. The workspace notice is rendered only for a synthetic session. Per-firm AI stays off by default.

Seed/reset and evaluation entry points perform a fail-closed operator preflight. A restricted runtime login cannot prove that there is no private firm, so it is refused. Every fixture SQL transaction also holds an Organization lock and refuses any TENANT_PRIVATE firm, including firms outside the two named fixtures. The Test site workflow checks before migration/reload. No hosted workflow was run by the builder.

Saved structural results re-resolve all saved past-job references, including broader/equivalent selections. Saved economics checks each selected job and supplier-offer job against its recorded commercial scope; lack of evidence capability also refuses evidence-bearing results. Deleted, missing, foreign or newly unreadable jobs make the result unavailable. Current access follows the existing history policy: published comparison-library records are readable within the firm, private history requires its existing role/assignment rules. Home retains its additional permission/source freshness checks and never reruns ranking or economics to read a result.

## Public API privileges

The forward API-privilege migration revokes PUBLIC function execution, including its global default. Revoking only anon/authenticated was insufficient because they inherited PUBLIC access. Existing effective runtime function permissions are retained explicitly; no runtime grant is widened. The local non-superuser migrate-deploy test creates Supabase-style API-role defaults first, then verifies that existing objects and newly created probes grant no API access. This is a local PostgreSQL simulation, not a hosted PostgREST or pooler test.

## Production bootstrap (#100)

The Product Director runs `scripts/production/setup-roles.sql` before the first migration. The existing NOLOGIN groups remain `stridebrain_app` and `stridebrain_identity`. Approved login names (PR #102 comment 7506287712) are `stridebrain_app_login` and `stridebrain_identity_login`, each INHERIT and a member only of its own group. No object grants go directly to these logins. Both are NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION and NOBYPASSRLS. The script never sets a password and rejects incompatible existing role shapes.

`stridebrain_operator` is the separate migration login: NOSUPERUSER, NOCREATEDB, CREATEROLE, NOREPLICATION, BYPASSRLS. It has CREATE on the target database (the first migration creates the public schema), USAGE/CREATE on public, and ADMIN membership in the two groups so migrations can maintain grants. The bootstrap administrator retains membership in the operator so it can configure that owner’s default privileges. The operator owns the objects it migrates, including the session-check function. Both runtime factories still refuse it. Its credential belongs only to GitHub's approved production environment, never Vercel. No existing migration is rewritten.

Local bootstrap, real migrate-deploy and runtime-denial tests cover this arrangement. Hosted pooler verification is still waiting for the Product Director; local evidence is not a substitute. See `docs/development/PRODUCTION.md` for the exact setup and acceptance record.
