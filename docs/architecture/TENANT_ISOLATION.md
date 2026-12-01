# Company data separation

Work in progress for #87. Do not deploy this draft as a completed production foundation.

The application retains capability, assignment and organization filters. A second barrier uses PostgreSQL forced row-level security: business rows match the transaction-local `stridebrain.organization_id`; unset or empty settings expose no rows. The firm-bound Prisma factory accepts a trusted RuntimeContext, never a request field, and starts each operation, callback transaction or batch transaction by setting that firm locally. No transaction surrounds an external model or mail call.

Two independently authenticated logins belong to NOLOGIN group roles. `stridebrain_app` has business CRUD and no Auth table access; Organization is SELECT/UPDATE only. `stridebrain_identity` handles Better Auth and identity resolution: CRUD on the five Auth tables and SignInCounter; SELECT only on Organization, Person, capability grants and project assignments; SELECT plus invitationStatus/joinedAt/updatedAt column updates on Membership; SELECT/INSERT on IdentityLink; SELECT/INSERT/UPDATE on DemoSession; insert-only AuditEvent. No IdentityLink UPDATE was needed for the existing empty-update upsert. SignInCounter belongs to the identity role because both sign-in and invitation throttles need the same counter; invitation business reads/writes still use the application role. Migrations and fixtures continue to use the operator connection. Runtime factories reject owner, superuser, bypass-RLS and mixed app/identity role connections.

## Commit-time session check

`public.stridebrain_session_is_live(text,text,text)` is the sole SECURITY DEFINER function executable by the business group. It is owned by the principal applying the migration. It uses static, schema-qualified SQL, a fixed search path, the database clock and the transaction's firm setting. It returns only a boolean and holds SHARE row locks on the matched session, user and identity link until the calling business transaction ends. PUBLIC and the identity group have no execution privilege. The application has no direct privilege on any of the five Auth tables.

The local migration principal is a superuser, so it can read those three tables under FORCE RLS. A hosted migration principal must likewise be able to read them under forced RLS; this has not been tested on the hosted pooler. A principal without the required access makes the function return false rather than authorize. Do not widen runtime grants to solve an operator setup failure.

The pre-existing SOURCE_LOCKS remain unchanged. These SHARE table locks still block other firms' writes during review. The reviewer calls for a separate issue before a second real firm. No TRUNCATE or MAINTAIN privileges were added.

The reviewer’s function decision and the issue's defaults remain provisional, awaiting the Product Director before merge.

## Adding a table

Give private records organizationId and a compound id/organizationId key. Add forced RLS, matching USING and WITH CHECK policies, and explicit runtime grants in a forward migration. Never grant identity access to business data. Check views as security-invoker reads. Test unfiltered reads, foreign writes and the no-firm case as a restricted login, not the owner.

## Local tests

With the local database administration connection in DATABASE_URL, run `npx vitest run tests/tenant-isolation`. The harness creates isolated databases and ephemeral restricted logins; production composition roots use those logins, while fixture setup uses a separate test-only owner client. The same setup applies to `npm run check`. No hosted database is involved.

Further #87 acceptance coverage, private-data mode and saved-result authorization remain pending at this delivery step.


## Read units (fix round 1)

Pure loaders can share a single firm-bound read-only transaction. The first statement sets both the firm and transaction_read_only. Default transaction timeouts remain; nested transactions/units are refused and a caught database failure still invalidates the unit. Lazy operations support catch/finally and execute once. Provider/mail adapters refuse calls inside a unit. Pure nested loaders reuse it; this is never a request-wide or assistant-turn-wide transaction.

Existing explicit-transaction loaders remain outside: Quote draft/issue/history, price lists, Home closed-job economics and internal-review actions/checks. The job workspace's pure read finishes before its internal-review action read starts. See SB-087 verification for the exact boundaries and tests.

The revised provisional timing gate still fails five flows after reducing round trips. Work stops there. Private-data mode, saved-result authorization and the remaining acceptance tests are not complete; do not deploy this draft.


## Application read units (fix round 2)

The application depends on ReadUnitPort; the server composition root implements it with the firm read unit. Home groups all open-desk reads in one unit, then loads closed-job lessons in their existing independent RepeatableRead transaction. The job workspace groups pure reads and finishes before internal-review reads. Explicit isolation/timeout transactions never join.

The request-cached shell loader shares firm lists and the own-account read. If that unit fails, it ends before each read retries independently, preserving account/identity when lists fail and lists/identity when account fails. Nested pure reads reuse an existing same-firm unit.

The once-only round-2 series compares main, 60db2d4 and this implementation. Home improved; five other flows measured slower than 60db2d4, triggering the instructed stop. See foundry/tasks/SB-087/verification.md and its transaction inventory. The remaining delivery sequence is incomplete.
