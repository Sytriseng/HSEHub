# HSEHUB Architecture

## Approved system boundaries

- **Frontend:** React, TypeScript, and Vite. It calls the versioned Express API and never connects directly to PostgreSQL.
- **Backend:** Node.js, Express, and TypeScript. It owns custom authentication, Argon2id password hashing, sessions, CSRF, approval workflows, RBAC, department isolation, business logic, audit logging, and database access.
- **Database:** Supabase PostgreSQL. Supabase provides PostgreSQL only; HSEHUB does not use Supabase Auth, Edge Functions, or Supabase Storage.
- **Files:** Microsoft SharePoint Document Libraries are the intended company document store. Existing SharePoint and OneDrive adapters remain backend-side and credential-gated.
- **Hosting:** Not decided.

```text
Browser (React/Vite)
        | HTTPS / HSEHUB API session + CSRF
        v
Express API (custom auth, RBAC, validation, department scope)
        | pg Pool using backend-only hsehub_runtime / DATABASE_URL
        v
Supabase PostgreSQL

Migration runner (separate process) ---- hsehub_migrator / SET ROLE hsehub_schema_owner
                                      ---- private hsehub_meta.schema_migrations

Express API ---- Microsoft Graph adapters ---- SharePoint / OneDrive
```

The Supabase database password and URLs belong only in the backend environment. Do not expose them through `VITE_*` variables or browser code. Do not grant the frontend direct database access.

## PostgreSQL connection strategy

The API uses the existing `pg` driver with a bounded pool (10 connections by default), five-second connection timeout, 30-second idle timeout, and TLS certificate verification enabled. Runtime traffic may use the Supabase transaction pooler because current application queries are independent parameterized statements and do not depend on session state or named prepared statements.

The Express process uses only the `hsehub_runtime` login through `DATABASE_URL`. The migration process requires a separate `DATABASE_MIGRATION_URL` for `hsehub_migrator`; it does not fall back to the runtime URL, and the runtime environment rejects migration credentials. The migrator explicitly `SET ROLE hsehub_schema_owner`, which owns HSE objects and the private `hsehub_meta.schema_migrations` ledger. The runner holds a **session-level advisory lock** while applying per-file transactions, so it requires a direct connection or Supabase session pooler; it refuses a transaction-pooler URL.

The runtime role receives only explicit grants matching current Express SQL call sites. It cannot create persistent application objects or access migration metadata. The runtime has no automatic access to future tables.

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for IPv4, pooler, SSL, migration, and credential guidance.

## Authorization and Supabase API boundary

HSEHUB authorization is enforced in Express, including department scoping. The existing migrations do not enable PostgreSQL row-level security or define RLS policies. Supabase's browser-facing Data API must not be used by the HSEHUB frontend; disable it for this project if not needed, or ensure database grants/policies prevent `anon` and `authenticated` access. Never expose a database-owner or service credential to clients.

## Frontend organization

Navigation entries remain defined in `src/config/navigation.ts`, and the existing Phase 1 application shell and dashboard are preserved. `src/services/api.ts` is the frontend-to-Express API boundary. Illustrative dashboard/demo content remains where live API data is not connected; it does not imply database access.

## Operational status

Supabase is the approved provider and the project's read-only connection was verified previously. Role provisioning and migrations have not been performed as part of this implementation. The Express authentication architecture, Microsoft adapters, and application hosting have not been replaced or deployed.
