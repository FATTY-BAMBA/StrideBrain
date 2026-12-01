-- Run locally in psql connected as the migration operator after the isolation migration.
-- On hosted infrastructure only the Product Director may run this file.
-- Do not capture the session or put passwords in arguments, source files or chat.
\set ON_ERROR_STOP on
\prompt 'Application login name: ' app_login
\prompt 'Identity login name: ' identity_login
BEGIN;
CREATE ROLE :"app_login" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE :"identity_login" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT stridebrain_app TO :"app_login";
GRANT stridebrain_identity TO :"identity_login";
COMMIT;
-- psql prompts without echoing and sends encrypted password material.
\password :app_login
\password :identity_login
\unset app_login
\unset identity_login
