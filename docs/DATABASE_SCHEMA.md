# Database Schema

## Approved database provider

Supabase PostgreSQL is the approved provider for development and production. Use PostgreSQL 16 or newer. The existing `pg` driver and SQL migrations are retained; all access stays behind the Express API. Supabase Auth, Edge Functions, Storage, and frontend database access are not used.

The Express backend requires `DATABASE_URL` for the `hsehub_runtime` login. Migrations require a separate `DATABASE_MIGRATION_URL` for `hsehub_migrator`; the migration runner has no runtime-URL fallback, and the Express process rejects migration credentials. TLS certificate verification remains enabled. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for configuration.

The database roles are provisioned from [provision_roles.sql](../server/database/provision_roles.sql). Run [configure_schema_owner.sql](../server/database/configure_schema_owner.sql) as the migration login before migrations and [grant_runtime_privileges.sql](../server/database/grant_runtime_privileges.sql) after migrations. The owner is `NOLOGIN`; the runtime login receives only the table grants used by current Express queries. Future tables require explicit reviewed grants.

## Migration inventory

The runner applies files in filename order and records each successfully applied filename in `hsehub_meta.schema_migrations`:

1. `001_phase2_foundation.sql` enables `pgcrypto`, then creates `audit_events`.
2. `002_auth_rbac.sql` creates departments, sites, roles, users, auth sessions, auth tokens, and login attempts; it seeds the six built-in roles.
3. `003_hse_modules.sql` creates incidents, inspections, HIRARC, corrective actions, chemicals, scheduled waste, training, fire safety, PTW, PPE, audits, notifications, and notification preferences.
4. `004_security_and_microsoft.sql` creates Microsoft OAuth state and connection storage, plus department-related indexes.
5. `005_department_isolation.sql` adds department ownership to corrective actions, scheduled waste, fire safety, and PTW, plus scoped indexes.

`hsehub_meta` is created by the owner setup script. The runner creates `hsehub_meta.schema_migrations` as `hsehub_schema_owner`, not as a numbered migration. It refuses to proceed if the legacy `public.schema_migrations` exists, so existing history cannot be silently ignored or overwritten. Migrations 002–005 depend on objects created in preceding migrations. Migration 001 requires permission to create the trusted `pgcrypto` extension if it is not already installed.

## Reviewed constraints and indexes

Static inspection of the SQL defines:

- UUID primary keys, with `gen_random_uuid()` defaults on most application entities; `auth_sessions.id`, `microsoft_oauth_states.state_hash`, and `schema_migrations.name` are text primary keys.
- Unique department name/code, site code, role name, user email/Microsoft OID, auth-token hash, OAuth state hash, and Microsoft connection user ID.
- Foreign keys from users, sessions, tokens, module records, notifications, and Microsoft records to their related entities. Auth-session/token and notification-preference ownership cascades on user deletion where declared.
- Check constraints for user status, auth-token purpose, and HIRARC likelihood/severity values from 1 through 5.
- Explicit indexes for audit chronology/actor, session owner/expiry, token lookup, login attempt lookup, incident and corrective-action status, notification lookup, and department-scoped users/module records.

Department ownership columns are defined on users, incidents, inspections, HIRARC, corrective actions, chemicals, scheduled waste, training, fire safety, PTW, PPE, and audits.

`audit_events` stores actor, action, entity type/ID, JSON details, IP address, user agent, and creation time. `auth_sessions` stores the session ID, user, CSRF-token hash, expiry/revocation, IP, and user agent. Notifications are stored in `hse_notifications`; per-user delivery preferences are stored in `hse_notification_preferences`.

## Migration convention

SQL migrations are stored in `server/migrations/`, run in filename order, and recorded in `hsehub_meta.schema_migrations`. The runner explicitly executes `SET ROLE hsehub_schema_owner`, takes a PostgreSQL session-level advisory lock, skips recorded filenames, and executes each new migration in its own transaction. It requires `DATABASE_MIGRATION_URL` and a direct connection or Supabase session pooler; transaction pooler mode is rejected.

```bash
npm --prefix server run migrate
```

## Foundation migration 001

- `hsehub_meta.schema_migrations`: private migration audit for the migration runner; the runtime role has no schema or table access.
- `audit_events`: application/security action records. Sensitive details must be stored minimally and redacted before logging; immutability is not enforced by these table definitions.

Production structured data may use SharePoint Lists behind an adapter. PostgreSQL and SharePoint schemas must remain semantically equivalent through explicit mapping definitions.

## Phase 2J Supabase compatibility status

The inventory above is based on static inspection of migrations 001–005. They use standard PostgreSQL table, constraint, index, transaction, and advisory-lock features. Migration 001 requests `pgcrypto`; Supabase PostgreSQL provides this extension, subject to the schema owner's database `CREATE` privilege if installation is needed. Migrations have not been run as part of this role-separation implementation, so resulting live schema and grants remain unverified.

The SQL is designed to be additive and uses `IF NOT EXISTS`/`ON CONFLICT` in relevant DDL/seeds. This does not repair arbitrary pre-existing schema drift: for example, `CREATE TABLE IF NOT EXISTS` leaves an existing table definition unchanged, and an existing department column would not gain a missing foreign key merely because an `ADD COLUMN IF NOT EXISTS ... REFERENCES` statement is rerun. Inspect the target project and migration history before applying any migration. No Supabase connection or migration was attempted during Phase 2J preparation.

The HSE department restrictions currently live in Express middleware/query scoping; the migrations do not enable RLS. Keep project database credentials backend-only and prevent Supabase Data API roles from reading or writing these tables unless a separately reviewed RLS design is introduced.
