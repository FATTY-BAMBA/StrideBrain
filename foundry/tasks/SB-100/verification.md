# Verification

8 December 2026. Early draft; implementation is not ready for review.

Verified: AGENTS.md; issue #100 and owner approval 7506181684; current main at 0151e8d; existing tenant-isolation migration and runtime role checks; Sentry EU decision.

The existing migration creates stridebrain_app and stridebrain_identity as NOLOGIN group roles. Issue #100 requests NOLOGIN groups and also names those same roles as the restricted logins. PostgreSQL cannot have two roles with one name. Proposed resolution: preserve those groups and add stridebrain_app_login and stridebrain_identity_login, each a member only of its respective group. Awaiting confirmation before implementing the bootstrap.

Not verified: implementation, npm run check, production TLS, hosted migration principal, Sentry delivery, backup restore, credential rotation, production timing, or history secret scan. No hosted work or paid evaluation performed. Hosted acceptance remains with the Product Director. No UI changes or screenshots.
