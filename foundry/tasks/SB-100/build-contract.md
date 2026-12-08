# Build contract

1. Inspect existing tenant roles, TLS, signing, identity and error boundaries.
2. Implement role bootstrap and local denial tests; certificate verification for runtime and migration connections.
3. Add main-only, production-environment migration workflow without seed or build-time migration.
4. Separate signing keys and verify production denial paths.
5. Add Sentry EU transport with allowlisted telemetry and payload tests.
6. Document Director-only setup, backup/restore, rotation, measurements and visibility options.
7. Run npm run check and CI; post Builder report. Hosted acceptance remains pending.

Never change test-site TLS settings, runtime database grants or existing migrations. No paid evaluation. No customer data or secrets in evidence. Production resources, approval settings, restore, rotation and timing are not claimed complete without Director evidence.
