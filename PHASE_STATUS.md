# HSEHUB Phase 2 Status

## Phase 2A — Backend Foundation
Status: Implemented — backend builds and frontend baseline preserved

Completed:
- Express and TypeScript application structure
- Zod environment validation
- PostgreSQL connection pool
- SQL migration runner
- Helmet, CORS, JSON limits, and centralized errors
- `/api/v1/health` and `/api/v1` API metadata endpoints
- Structured JSON logging with sensitive-key redaction
- Combined frontend/backend development scripts
- Phase 2 foundation migration for audit events

Verified:
- Frontend build passes
- Frontend lint passes
- Backend build passes
- API root responds
- Health endpoint reports degraded status when PostgreSQL is unavailable

Development PostgreSQL and production SharePoint credentials are infrastructure requirements and are not available in this workspace.

## Phase 2B — Authentication
Status: Implemented — backend and tests pass

Completed:
- Email/password registration and login
- Argon2id password hashing
- HttpOnly, Secure-in-production, SameSite=Strict session cookies
- CSRF token/session binding
- 12-hour server-side sessions
- Email verification and password reset token flows
- Login and brute-force attempt tracking
- Pending/rejected/suspended approval enforcement
- Controlled Super Admin bootstrap command for danialosh98@gmail.com
- Administrative status, role, department, and site assignment APIs
- Audit events for authentication and administration

## Phase 2C — RBAC and department restrictions
Status: Implemented — backend and tests pass

Completed:
- Six requested roles with permission sets
- Server-side permission middleware
- Wildcard System Administrator permission
- Department-scoped user and HSE module reads
- Permission checks for users, incidents, inspections, HIRARC, chemicals, waste, training, PTW, documents, reports, and audit

## Phase 2D/2E — Storage and Microsoft adapters
Status: Architecture implemented; external connection pending credentials

Completed:
- Mock OneDrive-compatible document API
- Document status, folders, files, upload, download, delete and 10 MB/type validation
- Microsoft Graph configuration interface
- SharePoint production adapter interface and not-configured fail-safe
- Suggested SharePoint list inventory
- Microsoft setup documentation

## Phase 2F — HSE modules
Status: Implemented through generic CRUD API foundation

Completed:
- Incidents and near-miss records
- Inspections
- HIRARC
- Corrective actions
- Chemicals
- Scheduled waste
- Training
- Fire safety
- Permits to work
- PPE
- Audits
- SQL migrations and server-side permission checks
- Frontend API-backed module workspace for supported destinations

## Phase 2G — Workflows and notifications
Status: Foundation implemented

Completed:
- User approval, incident, corrective-action and role assignment audit hooks
- In-app notification tables and preferences
- Notification read/preference APIs
- Email and Teams adapters remain intentionally unconfigured and documented

## Phase 2H — Dashboard and reporting
Status: Partially integrated

Completed:
- Database-backed KPI API
- Database-backed audit activity API
- Frontend live/demo source indicator
- Existing Phase 1 dashboard design and demo data preserved

Remaining implementation:
- Replace every static KPI/chart dataset with live API data after PostgreSQL and authorization are available
- CSV/PDF exports
- Advanced date/department/site filters

## Phase 2I — Testing and deployment readiness
Status: In progress

Files changed in this continuation:
- `server/migrations/002_auth_rbac.sql`
- `server/migrations/003_hse_modules.sql`
- `server/src/auth/crypto.ts`
- `server/src/auth/service.ts`
- `server/src/database/seed-super-admin.ts`
- `server/src/middleware/auth.ts`
- `server/src/middleware/departmentScope.ts`
- `server/src/routes/auth.routes.ts`
- `server/src/routes/users.routes.ts`
- `server/src/routes/modules.routes.ts`
- `server/src/routes/storage.routes.ts`
- `server/src/routes/dashboard.routes.ts`
- `server/src/routes/notifications.routes.ts`
- `server/src/microsoft/graph.ts`
- `server/src/sharepoint/adapter.ts`
- `server/src/onedrive/mock.ts`
- `server/src/tests/auth.test.ts`
- `src/services/api.ts`
- `src/pages/LoginPage.tsx`
- `src/pages/ModulePage.tsx`
- `src/pages/DashboardPage.tsx`
- `src/App.tsx`
- `docs/MICROSOFT_SETUP.md`

Tests performed:
- Backend TypeScript build
- Backend TypeScript lint/typecheck
- Backend Vitest/Supertest suite
- Frontend build
- Frontend oxlint

Test results:
- Backend build passes
- Backend test suite passes
- Frontend build passes
- Frontend lint passes

External credentials or permissions still required:
- Running PostgreSQL development instance and migrations
- Microsoft Entra tenant ID, client ID, redirect URI, approved scopes, client secret, and administrator consent
- Authorized SharePoint site/document library configuration
- SMTP/Teams credentials only if and when real notifications are explicitly approved

The application remains intentionally non-deployed. Production SharePoint and Microsoft resources are not accessed without authorized credentials.

## Complete Technical Audit
Status: Audit completed; locally resolvable security fixes implemented

Audit scope:
- Inspected frontend routes, backend source, migrations, authentication, authorization, Microsoft/SharePoint adapters, module APIs, notifications, dashboard integration, tests, environment templates, and deployment documentation.
- Verified all 18 Phase 1 navigation destinations remain routed through the existing application shell.
- Confirmed the frontend build and lint pass.
- Confirmed backend build/typecheck and backend tests pass.

Security fixes applied:
- Removed password-reset and email-verification tokens from API responses.
- Restricted assignment of the System Administrator role to an existing System Administrator and blocked self-promotion.
- Added department scoping to HSE module list, detail, create, update, and delete operations where records are department-owned.
- Restricted dashboard audit activity to `audit.read`.
- Added encrypted server-side storage fields for Microsoft OAuth state and connection tokens.
- Implemented fail-safe CORS origin rejection and test coverage for unauthenticated module/storage access.
- Added Zod create/patch schemas for the HSE module CRUD API.
- Added Microsoft OAuth/PKCE routes and Graph OneDrive/SharePoint adapter implementations behind explicit mock/not-configured modes.

Route assessment:
- Dashboard and `/modules/:moduleId` routes remain operational.
- `/login` is preserved as an additional authentication route.
- 8 supported HSE destinations currently use API-backed CRUD: incident, inspections, risk/HIRARC, chemical, training, permits, PPE, and fire safety.
- 10 destinations remain Phase 1 placeholders: calendar, documents (separate storage API exists), machinery, organisation, health, compliance, reports, continuity, administration, and unimplemented dedicated screens. Document storage is available through `/api/v1/storage` but the frontend documents page is not yet a full document-management UI.

Outstanding implementation gaps:
- PostgreSQL was unavailable and `psql` is not installed, so migrations, seed, real authentication, and integration tests requiring a database were not executed successfully.
- Microsoft OAuth is implemented as a credential-gated architecture but has not been successfully tested against an authorized Entra tenant.
- Personal OneDrive Graph operations are implemented but have not been authorized/tested with a real account.
- SharePoint Graph CRUD is implemented but remains untested and unavailable without tenant/site/list consent.
- Email and Teams notification sending remain intentionally unconfigured; in-app notification CRUD works only with a connected database.
- Dashboard KPI API exists, but all visible Phase 1 charts and tables remain demo/static until live replacement is completed for every KPI/chart.
- CSV/PDF export, scheduled reminder jobs, and all dedicated workflow UIs are incomplete.
- The 10 placeholder module destinations remain placeholders rather than complete Malaysian HSE workflows.

Final exact test results:
- Frontend `npm run build`: Passed; Vite built 2835 modules.
- Frontend `npm run lint`: Passed; no lint errors.
- Backend `npm run build`: Passed.
- Backend `npm run lint`: Passed.
- Backend `npm test` historical audit snapshot: superseded by the integration validation section below.
- PostgreSQL migration execution: Not executed; PostgreSQL and `psql` unavailable in the audit environment.
- Microsoft authorized testing: Not performed; credentials and tenant administrator consent unavailable.
- SharePoint/OneDrive live testing: Not performed; credentials and authorized resources unavailable.

External credentials and permissions still required:
- Running PostgreSQL URL and database migration execution.
- Microsoft Entra tenant ID, client ID, client secret, redirect URI, approved scopes and administrator consent.
- Authorized SharePoint site and list/document-library IDs.
- Optional SMTP and Microsoft Teams webhook/Graph configuration, only with explicit testing approval.

No deployment or production Microsoft access was attempted.

## Phase 2 Integration Validation
Status: Stabilization validation completed; database and external credential testing remain blocked

Migration and database validation:
- Migration files exist in ordered prefix sequence: `001_phase2_foundation.sql`, `002_auth_rbac.sql`, `003_hse_modules.sql`, `004_security_and_microsoft.sql`, `005_department_isolation.sql`.
- Migration runner executes files alphabetically in a transaction and records them in `schema_migrations`.
- Added migration `005_department_isolation.sql` to add department ownership columns and indexes for corrective actions, scheduled waste, fire safety and PTW.
- Docker and `psql` are not installed or available in the current Windows environment, so PostgreSQL migrations and live database operations could not be executed here.
- Added `docker-compose.yml` and Windows PostgreSQL setup instructions in `docs/DEPLOYMENT.md`.

Implementation validation:
- Registration, login, logout, verification, reset, session lookup and approval routes are implemented but require a live migrated PostgreSQL database for end-to-end execution.
- Super Admin seed is controlled by `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` and the fixed initial email; public registration cannot grant the role.
- System Administrator assignment is restricted to an existing System Administrator and self-promotion is blocked.
- CSRF is required for authenticated mutations and sessions expire after 12 hours. Session and PKCE/OAuth token values are hashed or encrypted server-side as applicable.
- Department ownership is enforced in list/detail/create/update/delete operations for department-owned HSE tables. Dashboard KPI queries for departments also scope incidents, corrective actions, training and inspections.
- Dashboard audit activity requires `audit.read`; dashboard-only roles cannot read the audit feed.
- Zod schemas now validate create and patch payloads for incidents, inspections, HIRARC, chemicals, training, PTW, PPE and fire safety.

Microsoft/storage validation:
- Microsoft status and authorize endpoints fail safely with `MICROSOFT_NOT_CONFIGURED` when credentials are absent.
- OneDrive mock adapter and mock document API are available without Microsoft credentials.
- The SharePoint adapter throws a not-configured error unless instantiated with Graph configuration; company resources cannot be accessed with placeholder credentials.
- OAuth callback, OneDrive Graph and SharePoint Graph code remain untested against authorized Microsoft infrastructure.

Exact validation test results:
- Frontend `npm run build`: Passed; Vite built 2835 modules.
- Frontend `npm run lint`: Passed; no errors or warnings.
- Backend `npm run build`: Passed.
- Backend `npm run typecheck`: Passed.
- Backend `npm run lint`: Passed (same TypeScript typecheck command).
- Backend `npm test`: Passed; 2 test files and 17 tests passed.
- Previous discrepancy resolved: the implementation now reports 17 tests across 2 files; no 9-test count remains authoritative.
- PostgreSQL live migration test: Not executed; Docker and `psql` unavailable.
- Registration/login/approval/password-reset database integration test: Not executed; live PostgreSQL unavailable.
- Microsoft OAuth, personal OneDrive and SharePoint live tests: Not executed; credentials, tenant consent and authorized resources unavailable.

Outstanding blockers:
- Install or provide Docker Desktop or a local PostgreSQL server and execute `npm run migrate`.
- Provide an approved Microsoft Entra app registration and tenant/redirect configuration before OAuth testing.
- Provide authorized personal OneDrive account consent or approved tenant resources before Graph file testing.
- Provide authorized SharePoint site, list and document-library configuration before production adapter testing.
- Configure SMTP/Teams only with credentials and explicit testing approval.

No deployment or real company data connection was performed.

## Phase 2 Database Activation Validation
Status: Local activation prepared; PostgreSQL execution blocked by missing local runtime

Environment verification:
- No `server/.env` file or database-related process environment overrides were present. Existing configuration was not overwritten.
- Runtime configuration resolves to PostgreSQL at `localhost:5432`, database `hsehub_dev`, username `hsehub`, in development mode.
- `Test-NetConnection localhost -Port 5432` returned `False`.
- Docker and `psql` commands are unavailable; no PostgreSQL Windows service was found.
- No migration command was run because a running database and target could not be confirmed. This follows the no-accidental-target requirement.

Migration review:
- Ordered files: `001_phase2_foundation.sql`, `002_auth_rbac.sql`, `003_hse_modules.sql`, `004_security_and_microsoft.sql`, `005_department_isolation.sql`.
- Static review found no `DROP`, `TRUNCATE`, or `DELETE` statements in the five migration files.
- Tables use `CREATE TABLE IF NOT EXISTS`, indexes use `CREATE INDEX IF NOT EXISTS`, and department additions use `ADD COLUMN IF NOT EXISTS`; role seeds use `ON CONFLICT DO NOTHING`.
- The runner records applied filenames in `schema_migrations`, skips previously recorded files, runs each SQL file in a transaction, and now holds a PostgreSQL advisory lock to serialize concurrent migration processes.
- Added a migration validation test for expected ordering, additive DDL, runner tracking, transaction statements and advisory locking.
- Actual PostgreSQL DDL, constraints, foreign keys, indexes, rerun behavior and rollback were not verified against a server.

Development database setup:
- Added/updated the Windows Docker Compose instructions in `docs/DEPLOYMENT.md`.
- Added a safe create-if-absent `.env` copy command, expected database/user/port, a `current_database()`/`current_user` preflight, migration and tracking verification commands.
- `docker compose stop postgres` preserves the named volume. The guide explicitly warns against `docker compose down -v`.
- Compose uses a local development-only database configuration; never reuse it for company or production records.

Integration test coverage added:
- Route-layer CRUD request tests exercise list, detail, create, update and delete on all eight supported HSE module endpoints using a mocked database adapter.
- Department scoping, forced department assignment, missing-department denial, CSRF rejection and manager privileged-role assignment denial are tested at the request boundary with the adapter mocked.
- Microsoft OAuth fail-closed behavior, mock OneDrive metadata, unconfigured SharePoint failure, dashboard/audit permissions, notifications authentication, module validation and migration metadata are covered by existing tests.
- These are not PostgreSQL integration tests. Registration, valid email verification, login/logout, user approval, password reset, Super Admin bootstrap, real audit writes, dashboard queries and notification persistence remain unverified against PostgreSQL.
- Email verification/reset delivery is not configured; no SMTP credentials or delivery adapter are available, so valid token lifecycle flows cannot be tested end to end.

Exact current validation results:
- Frontend `npm run build`: Passed; Vite transformed 2835 modules. Existing bundle-size warning remains (>500 kB).
- Frontend `npm run lint`: Passed.
- Backend `npm run build`: Passed.
- Backend `npm run typecheck`: Passed.
- Backend `npm run lint`: Passed (configured as `tsc --noEmit`).
- Backend `npm test`: Passed; 3 test files, 30 tests passed.
- Migration static safety/order tests: Passed as part of the backend suite.
- PostgreSQL connection/migrations/database-backed integration tests: Not run; local database runtime unavailable.

Remaining blockers:
- Install/start Docker Desktop or install a local PostgreSQL service, then verify the target database/user using the Windows instructions before running migrations.
- Execute and verify all five migrations against the intended empty/development database; rerun once to confirm migration tracking skip behavior.
- Run database-backed auth, approval, role, department isolation, audit, all module CRUD, dashboard and notifications tests.
- Configure an approved email delivery mechanism before testing verification and reset token delivery.
- Microsoft/OneDrive/SharePoint testing remains blocked on approved credentials and consent and is outside this local PostgreSQL activation.

No existing database was contacted or modified, no user data was overwritten, and no company resources or deployment were accessed.

## Phase 2J — PostgreSQL activation and database initialization
Status: Historical local-PostgreSQL check blocked; superseded by the approved Supabase database architecture below.
The Docker/local PostgreSQL next steps recorded in this historical section are no longer current; use the Supabase setup below.

Pre-flight review:
- Read `README.md`, `docs/DEPLOYMENT.md`, `docs/DATABASE_SCHEMA.md`, `docker-compose.yml`, all five migrations, the database pool and migration runner, environment validation, package scripts, and all three existing backend test files.
- Compose selects `postgres:16`, database `hsehub_dev`, user `hsehub`, host port `5432`, a named persistent `hsehub_postgres` volume, and a `pg_isready` health check. Its hard-coded `hsehub` password is for local development only.
- Backend `DATABASE_URL` defaults to `localhost:5432`, database `hsehub_dev`, user `hsehub`; no `server/.env` or process/user/machine `DATABASE_URL` override was present. No local configuration was overwritten.
- Migration 001 enables `pgcrypto`; migrations 002–005 depend on earlier objects. The runner sorts migration filenames, records names in `schema_migrations`, uses a PostgreSQL advisory lock, and wraps each migration in a transaction.
- Static review found no destructive `DROP`, `TRUNCATE`, or `DELETE` statements in the five migrations. DDL/seeds use idempotence patterns. Existing schema drift still needs inspection; idempotent DDL does not repair conflicting pre-existing definitions.

Workstation check (2026-12-09):
- Windows; Node.js v24.21.0 and npm 11.19.0 are installed.
- Docker Desktop, Docker CLI/Compose, PostgreSQL, `psql`, and a PostgreSQL Windows service were not found. `localhost:5432` was unreachable.
- No database process or Compose service was started. No volume or database was changed.
- Database connection identity/version, migration execution or rerun, resulting schema, and PostgreSQL-backed behavior are therefore unverified.

Test and security verification:
- Existing test files include Argon2id and middleware/unit/request tests, route-level module CRUD tests with the database adapter mocked, and static migration file/order checks. They are not real PostgreSQL integration tests.
- Frontend build/lint and backend build/typecheck/lint/tests were attempted but could not start because project-local `tsc`, `oxlint`, and `vitest` executables are missing. Dependency installation was not performed.
- No live database auth/session/token lifecycle, database-backed role/department behavior, CRUD persistence, dashboard, notification, or audit tests were run. No PostgreSQL security verification was possible.
- Existing earlier Phase 2 validation results remain historical and are not represented as Phase 2J execution results.

Documentation updated:
- `README.md`, `docs/DEPLOYMENT.md`, and `docs/DATABASE_SCHEMA.md` now describe the current architecture, safe Windows setup, reviewed schema, and this workstation's unverified/blocked status.

Remaining blockers and next action:
- Install Docker Desktop using `winget install --id Docker.DockerDesktop --exact`, complete first-run setup, and wait until the Docker engine reports running.
- Before starting Compose, inspect containers and the `hsehub_postgres` volume. If the volume exists and its contents/ownership are not confirmed, stop and inspect; do not delete or replace it.
- Once the development target is confirmed safe, follow `docs/DEPLOYMENT.md` to start the PostgreSQL service, verify `current_database()`, `current_user`, and server version, then run the existing migration runner.
- Restore locked npm dependencies with `npm ci` at the repository root and `npm ci --prefix server` before rerunning Phase 8 checks. Then run dedicated PostgreSQL integration tests; do not label mocked tests as live DB tests.
- Email delivery, Microsoft/SharePoint/OneDrive authorized live tests, and deployment remain out of scope or blocked by credentials/consent.

## Phase 2J — Supabase PostgreSQL integration preparation
Status: Supabase read-only connection verified; migrations and role provisioning deferred

- Supabase PostgreSQL is the approved database provider. The Express API remains the only application database client; custom authentication and authorization remain unchanged.
- The project CA fingerprint was matched against the observed Supabase Root 2021 CA. Read-only `db:check` succeeded against PostgreSQL 17.12 with SSL mode `require`.
- Runtime and migration connections originally used the same elevated role. Phase 2K identified the need for separate least-privilege roles; Phase 2L records the implementation.
- No migration or database write was performed during Phase 2J or the subsequent role-separation implementation.

## Supabase TLS connection troubleshooting
Status: Official project CA fingerprint matched; read-only PostgreSQL connection verified

- PostgreSQL STARTTLS diagnostics reproduced the certificate-chain error while certificate verification remained enabled.
- The project CA obtained through the Supabase Dashboard matched the previously observed Supabase Root 2021 CA fingerprint.
- The runtime and migration pool configuration loads the configured CA and retains `rejectUnauthorized: true`; no insecure TLS fallback was added.
- The read-only `db:check` succeeded against PostgreSQL 17.12 with SSL mode `require`.
- No migrations or database writes were performed during TLS troubleshooting.

## Phase 2K — Supabase migration pre-flight
Status: Audit completed; NOT READY for migration execution

- Static review covered migrations 001–005, the runner, connection configuration, SQL call sites, and the live catalog using read-only queries.
- The inspected database had no HSE application tables or migration ledger. `pgcrypto` 1.3 was installed in the `extensions` schema.
- Runtime and migration connections used the same elevated `postgres` role. It had `CREATEDB`, `CREATEROLE`, `BYPASSRLS`, database `CREATE`, and `public` schema `CREATE`.
- No backup was created or verified. Local `pg_dump`, `pg_restore`, Supabase CLI, and Docker were unavailable at audit time. This remains a separate deployment blocker.
- No migration or database write was performed.

## Phase 2L — Database role separation
Status: Backend implementation and reviewed provisioning scripts prepared; live provisioning deferred

- Express uses only `DATABASE_URL`; the environment rejects migration credentials. The migration process loads `DATABASE_MIGRATION_URL` separately and fails closed if it is missing or uses the Supabase transaction pooler.
- The migration runner verifies the `hsehub_migrator` login, explicitly sets `hsehub_schema_owner`, preserves session advisory locking and per-migration transactions, and uses `hsehub_meta.schema_migrations`. It refuses to proceed when a legacy ledger exists outside the private schema.
- Added role provisioning, owner setup, and explicit runtime-grant scripts. The runtime grant list is based on current SQL call sites; no future-table grants are configured.
- Added a read-only runtime role verifier and unit tests. These mock/unit tests do not replace PostgreSQL role integration testing.
- The migration role credentials, role provisioning, runtime grants, database verification, and migration execution have not been performed in this phase. No live Supabase connection or SQL was used.
- Backend typecheck: passed. Backend build: passed. Backend lint: passed. Backend tests: passed, 56 tests across 6 files.
- `db:check`, `db:role-check`, provisioning SQL, and migrations were not run because this phase explicitly prohibits live database access and writes.
- Remaining blockers: verify administrator privileges and backup availability, provision roles in a controlled window, apply migrations only after explicit approval, then run `db:check` and `db:role-check` with the runtime login and perform PostgreSQL integration tests.

## Phase 2N — Backup and recovery readiness
Status: Runbook prepared; backup not created or verified; NO-GO for provisioning or migrations

- Current environment check: Node.js `v24.21.0` and npm `11.19.0` are available. `pg_dump`, `pg_restore`, `psql`, and Supabase CLI are not available on PATH.
- The project was previously verified as PostgreSQL `17.12`; the version was not rechecked during this documentation phase. The runbook recommends PostgreSQL 17.x client tools.
- Supabase plan, latest automatic backup timestamp, retention, and PITR availability/recovery points have not been verified in the project Dashboard.
- Added `docs/BACKUP_RECOVERY.md` with the plan/backup checklist, Windows installation guidance, TLS-verified custom-format backup steps, checksum/TOC verification, restore rehearsal runbook, risks, and Danial's first-backup checklist.
- No live database connection, backup, restore, role provisioning, migration, or database write was performed. No backup is claimed to exist or to be verified.
- Recommendation: NO-GO for role provisioning or migrations until a successful off-repository backup is produced, its SHA-256 and archive TOC are recorded, and a restore rehearsal into a separate disposable Supabase project succeeds and is approved.

## 2026-12-11 — Full local technical audit
Status: Local audit completed; external activation remains blocked

- Frontend production build passed; Vite transformed 2835 modules. The existing bundle-size warning remains for the 743.63 kB JavaScript asset.
- Frontend lint passed with no lint findings.
- Backend production build passed.
- Backend test suite passed: 6 test files and 56 tests.
- Production dependency audit passed for both the frontend and server: 0 vulnerabilities.
- Git working tree was clean before this audit-status update.
- `npm --prefix server run db:check` and `npm --prefix server run db:role-check` were attempted but stopped by the intended environment guard because migration credentials were present in the runtime environment. No live database connection or database write was performed.
- PostgreSQL migrations, role provisioning, backup verification, database-backed integration tests, Microsoft live tests, OneDrive live tests, SharePoint live tests, and SMTP/Teams delivery tests remain unperformed until the required credentials and approvals are available.
- A 100% complete project claim would require these live activation checks in addition to the passing local implementation tests.

## 2026-12-11 — Security finding remediation
Status: High-severity department and Microsoft identity findings fixed locally

- Department-scoped users status and assignment mutations now verify the target user department and reject cross-department targets.
- Department-scoped assignments cannot move users or assignments outside the actor department; System Administrator wildcard access remains unchanged.
- Microsoft login no longer links accounts solely by email match. Login requires a stored Microsoft OID and tenant match; existing email accounts require an authenticated explicit linking flow.
- Explicit Microsoft linking rejects identities already assigned to another account.
- Added focused regression tests for cross-department user mutations and Microsoft identity resolution.
