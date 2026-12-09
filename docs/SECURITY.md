# Security Notes

## Application boundaries

- The browser communicates only with the Express API. Never put database credentials, Microsoft client secrets, private keys, or Supabase service/database credentials in frontend code or `VITE_*` variables.
- Express owns HSEHUB custom authentication, Argon2id password hashing, sessions, CSRF, user approval, RBAC, department isolation, input validation, and audit logging. Do not treat frontend routes or displayed role labels as access controls.
- Supabase is PostgreSQL only. HSEHUB does not use Supabase Auth, Edge Functions, or Supabase Storage.
- SharePoint and OneDrive adapters remain server-side and require authorized configuration before live access.

## Database credentials and connectivity

- `DATABASE_URL` is the Express runtime connection and must authenticate as `hsehub_runtime`. Keep it in the ignored backend `server/.env` or an approved server-side secret manager.
- `DATABASE_MIGRATION_URL` is required only by the migration command. Keep it out of the Express process and `server/.env`; locally, the migration command alone loads ignored `server/.env.migration`. Use the separate `hsehub_migrator` login, which can `SET ROLE hsehub_schema_owner`.
- `hsehub_schema_owner` is `NOLOGIN` and owns HSE objects and `hsehub_meta.schema_migrations`. `hsehub_runtime_privs` is a `NOLOGIN` group with explicit table grants. The runtime login must not own tables, assume the owner role, create persistent objects, or access the private migration schema.
- Provision roles using the reviewed SQL under [server/database](../server/database/). Runtime grants are enumerated per table; future tables receive no automatic DML grants. Do not modify Supabase-managed role attributes or globally revoke privileges from `PUBLIC`.
- Keep the Supabase CA file outside the repository and obtain it from the intended project's Dashboard.
- TLS certificate verification is enabled by default. Do not disable it for remote connections or work around certificate errors with `rejectUnauthorized: false`.
- Logs must not contain connection strings, passwords, or raw database error messages. Database operational logs include only safe error codes.
- Keep Supabase's browser-facing Data API disabled if not needed. Otherwise ensure unauthenticated `anon` and `authenticated` roles cannot access HSEHUB tables.

The database currently grants `TEMPORARY` to `PUBLIC`, so the runtime role can create session-local temporary tables. It cannot create persistent HSE objects under the proposed grants. Removing temporary-table access would require a separately reviewed database-wide privilege change and is intentionally not part of this implementation.

## Authorization and row-level access

Department isolation is currently enforced in Express queries and middleware. Migrations 001–005 do not enable PostgreSQL RLS or define RLS policies; do not assume Supabase RLS provides a second enforcement layer. Any future RLS design must account for the custom HSEHUB session/department context and be separately reviewed and tested.

## Verification status

Configuration and error-handling unit tests cover URL validation, strict SSL settings, pool defaults, migration pooler selection, failure handling, and log redaction. Role-check and migration-runner tests use mocks and temporary local files; they are not PostgreSQL integration tests. `npm run db:role-check` is a read-only check for the provisioned runtime role. This implementation task does not connect to Supabase or execute role SQL or migrations. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for controlled provisioning steps.

Live Microsoft Entra, Graph, SharePoint, OneDrive, email, and Teams access remains unverified and requires approved credentials and consent. No production deployment has been performed.
