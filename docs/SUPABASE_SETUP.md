# Supabase PostgreSQL Setup

Supabase is HSEHUB's approved PostgreSQL provider. Supabase supplies the database only: HSEHUB continues to use its Express API, custom authentication, Argon2id hashes, sessions, CSRF, approval workflow, RBAC, department checks, and Microsoft storage adapters. Do not use Supabase Auth, Edge Functions, Supabase Storage, or direct browser-to-database access.

The HSEHUB Supabase project has been created, and a prior read-only connection was verified with the project CA. The role-separation implementation described here has not been applied to that project. Do not run provisioning or migration commands until the project, schema history, backup, and approval are confirmed.

## 1. Create a Supabase project

1. Sign in to the Supabase Dashboard using the organization's approved account.
2. Create a separate development project. Do not use production or real company data for initial testing.
3. Choose a region near the expected API hosting region and users. Hosting has not yet been selected; revisit the region decision when hosting is decided to avoid unnecessary latency.
4. Choose PostgreSQL 16 or newer. The existing Compose reference is PostgreSQL 16; the migrations use standard PostgreSQL features.
5. Generate and store the database password in an approved password manager. Do not send it in chat, commit it, or put it in a frontend variable.

Keep development, staging, and production in separate projects. Review the project's backup/PITR plan before using non-disposable data.

## 2. Choose connection modes

In the project dashboard, open **Connect** and copy the connection strings rather than assembling credentials by hand. Use the exact project host, port, username, and database shown there.

| Connection | HSEHUB use | Notes |
| --- | --- | --- |
| Direct | Supported for runtime or migrations | Port is typically 5432. Direct database hosts can be IPv6-only; use only if the backend host has IPv6 connectivity or the project has IPv4 support. |
| Session pooler | Preferred migration connection; also supported for runtime | Preserves a server session and supports the runner's session-level advisory lock. It is also suitable where IPv4 connectivity is required. |
| Transaction pooler | Suitable runtime option | Typically port 6543; it supports stateless app queries and scales many client connections. It does not preserve session state between transactions and must not be used by the migration runner. |

The current Express API uses a bounded `pg.Pool` and independent parameterized queries. It does not use named prepared statements, temporary tables, or session variables in application request flows. Transaction pooling is therefore suitable for runtime queries, subject to normal testing. If future code uses session state or named prepared statements, review pooler compatibility first. Long-running transactions should be avoided.

The migration runner holds a PostgreSQL session-level advisory lock, executes each migration in a transaction, and releases the lock on the same connection. It requires `DATABASE_MIGRATION_URL`, uses the `hsehub_migrator` login, and explicitly switches to `hsehub_schema_owner`. It never falls back to `DATABASE_URL`. Use a direct or session-pooler URL, not transaction pooling.

## 3. Configure the backend environment (Windows PowerShell)

From the repository root, create the local backend environment file only if it does not already exist:

```powershell
if (-not (Test-Path server\.env)) {
  New-Item -ItemType File -Path server\.env | Out-Null
}
notepad server\.env
```

In the local `server/.env` file, retain the existing required backend settings and set the runtime connection only:

```dotenv
NODE_ENV=development
DATABASE_URL=
DATABASE_CA_CERT_PATH=
DATABASE_SSL=require
SESSION_SECRET=
```

Set `DATABASE_URL` to the dashboard connection for `hsehub_runtime`. Use the transaction pooler for the current stateless runtime queries if supported by the project, or a direct/session connection as appropriate. Set `DATABASE_CA_CERT_PATH` to the absolute path of the project CA file downloaded from the Dashboard; do not put that file in the repository.

Create the ignored file `server/.env.migration` separately for the migration command. Copy the tracked placeholder template only if the local file does not exist, then open it in a text editor:

```powershell
if (-not (Test-Path server\.env.migration)) {
  Copy-Item server\.env.migration.example server\.env.migration
}
notepad server\.env.migration
```

Its template contains no credentials:

```dotenv
NODE_ENV=development
DATABASE_MIGRATION_URL=
DATABASE_CA_CERT_PATH=C:\Users\YOUR_USER\.hsehub\supabase-ca.pem
DATABASE_SSL=require
```

Set `DATABASE_MIGRATION_URL` to the `hsehub_migrator` direct or session-pooler connection and set the CA path. `server/src/config/migration-env.ts` loads this file only for `npm run migrate`; Express neither loads nor accepts migration credentials. The migration URL is required and never falls back to `DATABASE_URL`.

The runtime's only database credential setting is `DATABASE_URL`; it rejects any `DATABASE_MIGRATION_*` variable. The migration environment requires `DATABASE_MIGRATION_URL` and rejects `DATABASE_URL`, so neither process can silently use the other process's database credential. Shared TLS settings and the public CA certificate path may appear in both files. The CA is used with `rejectUnauthorized: true`; do not disable certificate verification.

### Safely separating an existing local configuration

If `server/.env` already contains a migration URL, do not copy it into another file or paste it into a command, chat, or issue. Edit the existing file locally and remove its entire `DATABASE_MIGRATION_URL` entry. Confirm that `DATABASE_URL` is a connection for the least-privilege `hsehub_runtime` login. If it is not, replace it using the approved runtime secret source. Keep `DATABASE_CA_CERT_PATH` and `DATABASE_SSL=require`.

Create `server/.env.migration` from the placeholder template only when that file does not exist. Fill `DATABASE_MIGRATION_URL` locally from the approved secret source for the `hsehub_migrator` login, using Direct or Session Pooler (not Transaction Pooler). Keep the URL only in this migration file; do not reuse an elevated project-owner credential. If the correct `hsehub_migrator` credential is unavailable, leave the value blank and stop; do not provision roles or reset credentials as part of environment setup.

The following read-only local check reports only whether a migration variable name remains in the runtime file; it never prints values:

```powershell
function Get-EnvironmentKeys($path) {
  Get-Content $path | ForEach-Object {
    if ($_ -match '^\s*([^#=\s]+)\s*=') { $Matches[1].Trim() }
  }
}
$runtimeKeys = Get-EnvironmentKeys server\.env
$migrationKeys = Get-EnvironmentKeys server\.env.migration
if ($runtimeKeys | Where-Object { $_ -like 'DATABASE_MIGRATION_*' }) {
  throw 'Remove migration-only variables from server/.env before starting Express.'
}
if ($migrationKeys -contains 'DATABASE_URL') {
  throw 'Remove runtime database credentials from server/.env.migration.'
}
if ($migrationKeys -notcontains 'DATABASE_MIGRATION_URL') {
  throw 'Add the approved migration URL to server/.env.migration.'
}
```

Do not overwrite or delete either environment file. If `server/.env.migration` already exists, inspect/edit it locally rather than copying the template over it.

Set `SESSION_SECRET` to a unique random value of at least 32 characters. Never paste connection strings into documentation, issue reports, screenshots, browser variables, or source code. The `.env` files are ignored by Git.

`DATABASE_SSL=require` is the secure default. Supabase connections also require `DATABASE_CA_CERT_PATH` to point to a CA certificate obtained from that project's Dashboard under **Project Settings → Database → SSL Configuration**. Save the downloaded certificate outside the repository, for example under `%USERPROFILE%\.hsehub\supabase-ca.pem`, and set the absolute Windows path in `server/.env`. Do not trust a certificate copied from a server handshake or another website. The backend validates the PEM certificate and uses it as the TLS trust source while retaining certificate-chain and hostname verification.

The backend strips connection-string SSL mode hints and rejects insecure URL modes. Do not work around certificate errors by disabling verification. `DATABASE_SSL=disable` is accepted only for a loopback host in non-production, for optional local PostgreSQL; it is not valid for Supabase.

## 4. Provision and restrict database roles

- The browser receives only the Express API URL. Never use a Supabase database URL, service-role key, or database password in `VITE_*` variables.
- Do not enable HSEHUB frontend access through Supabase's Data API. Disable the Data API for the project if it is unnecessary; otherwise ensure `anon` and `authenticated` roles have no access to HSEHUB tables.
- HSEHUB migrations do not enable RLS or create RLS policies. Department authorization is currently enforced by Express. Do not assume Supabase RLS provides protection until a separate RLS design is reviewed and tested.
- Use the reviewed scripts in `server/database/` in this order, only after approval:
  1. `provision_roles.sql` as an approved database administrator. It creates the four HSEHUB roles, grants migration-owner schema privileges, and does not set passwords.
  2. Set unique `hsehub_migrator` and `hsehub_runtime` passwords interactively with `psql`'s `\password` command or through the approved secret manager. Never place passwords in SQL, command arguments, or logs.
  3. Connect as `hsehub_migrator` and run `configure_schema_owner.sql`. This creates the private metadata schema and owner-scoped default ACLs before migrations.
    4. Configure ignored `server/.env.migration` for the migration process, then run migrations only after explicit approval and backup verification.
    5. Connect as `hsehub_migrator` and run `grant_runtime_privileges.sql`. It grants only the current API query allowlist; future tables get no automatic DML grants.
    6. Put only the `hsehub_runtime` URL in the API environment, then run the read-only `db:role-check`.
- Do not use the project-owner credential for regular application traffic. The runtime has no persistent schema `CREATE`, database `CREATE`, owner membership, or migration-schema access.
- The database currently grants `TEMPORARY` to `PUBLIC`; this means the runtime login may create temporary tables. Removing that capability requires a separate impact assessment and is intentionally not done by these scripts.
- Use separate projects and secrets for development, staging, and production. Rotate credentials if a connection string is accidentally exposed.

For an approved provisioning window, use the session-pooler host from the Dashboard. These commands prompt for passwords; do not put credentials in the command line:

```powershell
$env:PGSSLMODE = 'verify-full'
$env:PGSSLROOTCERT = 'C:\Users\YOUR_USER\.hsehub\supabase-ca.pem'
psql --host '<session-pooler-host>' --port 5432 --username '<approved-provisioner>' --dbname postgres --password --set ON_ERROR_STOP=1 --file server/database/provision_roles.sql
```

In an interactive `psql` session authenticated as the approved provisioner, set both login passwords using `\password hsehub_migrator` and `\password hsehub_runtime`. Then connect as `hsehub_migrator` and apply the owner setup:

```powershell
psql --host '<session-pooler-host>' --port 5432 --username hsehub_migrator --dbname postgres --password --set ON_ERROR_STOP=1 --file server/database/configure_schema_owner.sql
```

Keep the PowerShell CA variables scoped to the provisioning session and remove them when finished:

```powershell
Remove-Item Env:PGSSLMODE
Remove-Item Env:PGSSLROOTCERT
```

## 5. Check connectivity without exposing credentials

Install the project's locked dependencies if not already present, then from the repository root run:

```powershell
npm ci --prefix server
npm --prefix server run db:check
npm --prefix server run db:role-check
```

`db:check` performs a read-only `SELECT version()`. `db:role-check` performs read-only catalog/privilege checks and requires the migrations and explicit runtime grants to be in place. Neither command prints a connection URL or password. A nonzero exit indicates failure; operational logs do not include raw connection errors.

Run these checks only when `server/.env` points to the intended project, the official CA path is configured, and the runtime URL uses `hsehub_runtime`. The implementation task does not run either check against Supabase.

### Connection choice for different network environments

- **IPv4-only backend:** use the session or transaction pooler. The direct host may require IPv6 unless IPv4 support is enabled for the project.
- **Runtime:** transaction pooling is supported for the current stateless query pattern. A session pooler is also supported where preserving sessions is useful.
- **Migrations:** use direct or session pooler only. The runner rejects Supabase transaction-pooler URLs because its advisory lock is session-level.
- **Connection limits:** the API pool defaults to 10 connections per process. Consider total replicas and Supabase project limits when sizing; do not increase the value blindly.

## 6. Run existing migrations safely

Do not run migrations against a project until its owner confirms the project, database, existing schema, and backup/recovery plan. Never run this procedure against an unknown or production project as a connectivity test.

1. Confirm `DATABASE_MIGRATION_URL` is a direct/session-pooler string and uses `hsehub_migrator`.
2. Take or verify a recoverable project backup before modifying a non-disposable database.
3. Inspect existing tables and both `public.schema_migrations` and `hsehub_meta.schema_migrations`. The runner refuses to create a new ledger if the legacy public ledger exists; reconcile history through a separately reviewed procedure first.
4. Provision roles and configure `hsehub_meta` as described above. Ensure the login passwords are stored only in their respective secret scopes.
5. From the repository root, execute the migration runner only after explicit approval:

   ```powershell
   npm --prefix server run migrate
   ```

6. Verify migration tracking in SQL Editor:

   ```sql
   SELECT name, applied_at
   FROM hsehub_meta.schema_migrations
   ORDER BY name;
   ```

   The expected entries are `001_phase2_foundation.sql` through `005_department_isolation.sql`. If a migration fails, stop. Preserve the database and error code for investigation; do not drop objects, recreate the project, or retry after changing its schema without review.

7. Apply the runtime grants using the migration login:

   ```powershell
   $env:PGSSLMODE = 'verify-full'
   $env:PGSSLROOTCERT = 'C:\Users\YOUR_USER\.hsehub\supabase-ca.pem'
   psql --host '<session-pooler-host>' --port 5432 --username hsehub_migrator --dbname postgres --password --set ON_ERROR_STOP=1 --file server/database/grant_runtime_privileges.sql
   Remove-Item Env:PGSSLMODE
   Remove-Item Env:PGSSLROOTCERT
   ```

8. Configure the Express process with only the `hsehub_runtime` URL and run:

   ```powershell
   npm --prefix server run db:check
   npm --prefix server run db:role-check
   ```

9. Verify tables, indexes, constraints, extension availability, and synthetic test operations in an approved test environment. A successful migration command alone does not demonstrate authentication, authorization, department isolation, or HSE CRUD correctness.

## 7. Troubleshooting

| Symptom | Checks |
| --- | --- |
| `DATABASE_URL is required` | Ensure `server/.env` exists and the backend process loads it. Set the value locally; do not add it to frontend configuration. |
| Invalid PostgreSQL URL | Copy the connection string from Supabase **Connect**. Confirm the scheme is `postgres://` or `postgresql://`; percent-encode special characters in credentials as required by the provider. |
| Connection timeout / no route | Confirm project status, host/port, network egress, allow-list settings, and IPv4/IPv6 support. Prefer the pooler if the backend cannot reach an IPv6-only direct endpoint. |
| Password authentication failure | Re-copy the connection string and reset credentials through the dashboard if needed. Do not paste the password into logs or support messages. |
| `SELF_SIGNED_CERT_IN_CHAIN` | Keep verification enabled. Obtain the project CA only from the Supabase Dashboard's Database SSL Configuration, set `DATABASE_CA_CERT_PATH`, and check the URL hostname. Do not trust a CA copied from the server handshake; do not add a `no-verify` mode or set `rejectUnauthorized` to false. |
| CA file rejected | Ensure `DATABASE_CA_CERT_PATH` names the PEM CA file downloaded from the intended project's dashboard, the file is current, and it contains a valid self-signed root CA. Keep it outside Git and never paste connection credentials into diagnostics. |
| Migration requires credentials | Set `DATABASE_MIGRATION_URL` in the migration-only environment or ignored `server/.env.migration`; runtime `DATABASE_URL` is never a fallback. |
| Migration refuses transaction pooler | Set the migration-only URL to a direct or session-pooler connection as `hsehub_migrator`. |
| Migration reports legacy ledger | Stop and reconcile `public.schema_migrations` without rerunning migrations or discarding history. |
| Runtime role check fails | Confirm the Express environment uses `hsehub_runtime`, apply only the reviewed runtime grant script, and investigate unexpected object/role grants. |
| `pg_advisory_lock` or extension permission error | Use the approved migration/owner role on a supported Supabase PostgreSQL project; stop if permissions differ from expectations. Do not bypass the lock or extension setup manually. |
| Connection limit errors | Review `pg.Pool` max per API process, process replicas, pooler selection, and Supabase limits. |

## 8. Backups and restore

Before any role provisioning or migration, complete the [backup and recovery readiness checklist and runbook](./BACKUP_RECOVERY.md). It documents the current unknown backup status, Windows PostgreSQL client installation, TLS-verified custom-format `pg_dump`, archive/checksum verification, and a restore rehearsal in a separate disposable Supabase project. Do not treat a successful `pg_restore --list` as proof of recoverability; a separate restore test is required.

## 9. Development versus production

Use separate Supabase projects and roles. Development should contain only synthetic test data. Production requires HTTPS API hosting, unique session secrets, restricted `CLIENT_ORIGINS`, a least-privilege runtime database role, separate migration credentials, monitored connection limits, and a tested backup/restore procedure. Application hosting remains undecided. No deployment, live Supabase connection, or migration is part of this setup work.
