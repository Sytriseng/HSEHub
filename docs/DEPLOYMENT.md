# Deployment Notes

Application hosting has not been selected. Supabase PostgreSQL is the approved database provider; HSEHUB's Express API remains the only application database client.

## Development

Install dependencies and configure `server/.env` using [SUPABASE_SETUP.md](./SUPABASE_SETUP.md):

```powershell
npm install
npm ci --prefix server
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
```

Start the API and frontend:

```powershell
npm run dev:all
```

## Supabase database operations

Use [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for connection details, TLS, reviewed role provisioning, migration ordering, and read-only verification. Before role provisioning or migrations, follow the [backup and recovery runbook](./BACKUP_RECOVERY.md).

Important operational rules:

- `DATABASE_URL` belongs only to the backend runtime and must use the `hsehub_runtime` login. Never set database URLs as `VITE_*` values.
- `DATABASE_MIGRATION_URL` is required only by the migration command. Store it in the migration-only secret environment or ignored `server/.env.migration`, never in the Express runtime environment or `server/.env`.
- Runtime may use the Supabase transaction pooler. Migrations need direct or session-pooler connectivity because they hold a session-level advisory lock.
- Run `server/database/provision_roles.sql` once using an approved database administrator. Set the two login passwords interactively or through a secret manager; do not put them in SQL files or command arguments.
- Using the migration login, run `server/database/configure_schema_owner.sql` before migrations. After approved migrations, run `server/database/grant_runtime_privileges.sql`, then verify the Express login with `npm --prefix server run db:role-check`.
- Confirm the Supabase project, existing schema/history, and recoverable backup before any migration. The runner refuses to proceed if the legacy `public.schema_migrations` ledger exists.
- This role-separation implementation was validated locally only; it has not connected to Supabase, provisioned roles, or run migrations.

If provisioning or a migration fails, stop and retain the database state for investigation. Do not retry after manual schema changes or drop roles/objects automatically. The schema-owner role must remain while it owns application objects. Runtime rollback to the old elevated URL is an emergency-only, time-bounded action; prefer stopping the API while resolving a runtime credential issue.

### Next verification commands

After role provisioning, approved migrations, and runtime grants are complete, run from the repository root:

```powershell
npm --prefix server run typecheck
npm --prefix server run build
npm --prefix server run lint
npm --prefix server test
npm --prefix server run db:check
npm --prefix server run db:role-check
```

`db:check` and `db:role-check` connect using the runtime URL and are read-only. Do not run `migrate` until the project, backup, role setup, and migration approval have been confirmed.

## Optional local PostgreSQL

`docker-compose.yml` remains available for isolated local development, but is not the primary or required database setup. It does not configure TLS. To use it only on a developer machine, set `DATABASE_SSL=disable` with a loopback-only `DATABASE_URL`; backend validation rejects this setting for remote hosts and production. Do not use its sample credentials or data for production.

## Production preparation

1. Select the application host and deploy the Express API and frontend through the approved hosting process.
2. Use separate Supabase development and production projects.
3. Configure a unique production `SESSION_SECRET`, HTTPS `CLIENT_ORIGINS`, a restricted backend database role, and TLS-verified Supabase URLs.
4. Keep migration credentials separate from runtime credentials and run migrations only through a reviewed release procedure.
5. Configure HTTPS termination and proxy trust explicitly.

Microsoft Entra, SharePoint, OneDrive, email, and Teams remain separately credential-gated. No deployment or real company data access is part of this phase.
