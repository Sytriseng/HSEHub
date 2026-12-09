# HSEHUB

**Integrated Health, Safety & Environment Management System**

HSEHUB is a single-company HSE management platform built with a React, Vite, and TypeScript frontend and a Node.js, Express, and TypeScript API. The backend includes PostgreSQL migrations, authentication and authorization foundations, and API-backed HSE modules. Dashboard demo content remains illustrative; Microsoft integrations are not configured for live use.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A Supabase PostgreSQL project configured for backend-only access

## Getting started

```bash
npm install
npm ci --prefix server
```

Create `server/.env` from the example if needed, configure the Supabase URLs manually, and follow [docs/SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md). Do not put database credentials in frontend settings.

Once configured, start the API and frontend:

```bash
npm run dev:all
```

For frontend-only work, use `npm run dev`. Vite prints a local development URL after startup. For builds:

```bash
npm run build
npm run preview
```

## Current features

- Responsive enterprise application shell with collapsible desktop sidebar and mobile navigation drawer.
- Dashboard KPI cards, trend charts, activity, and corrective-action views; demo content is illustrative where live data is not connected.
- API-backed foundations for authentication, department-scoped authorization, notifications, audit activity, and eight HSE module CRUD endpoints.
- Every sidebar destination has a working route; destinations without an implemented workflow remain placeholders.
- Search suggestions navigate to matching modules. Dashboard tables provide local text filtering.
- Notification entries can be dismissed or marked read for the current browser session.
- Microsoft/Graph adapters are credential-gated and have not been verified against a live tenant. No production tenant or company data is configured.

## Environment configuration

Frontend settings are documented in [.env.example](./.env.example). The backend template [server/.env.example](./server/.env.example) contains runtime settings only. Keep the `hsehub_runtime` URL in ignored `server/.env`; keep the separate migration URL only in ignored `server/.env.migration` or a migration-only secret scope. Never put credentials in `VITE_*` variables.

## Database architecture

Supabase PostgreSQL is the approved database provider. All data access is through the Express backend and its `pg` connection pool. The Express runtime uses `hsehub_runtime`; migrations require the separate `hsehub_migrator` login and `SET ROLE hsehub_schema_owner`. The private ledger is `hsehub_meta.schema_migrations`. HSEHUB does not use Supabase Auth, Edge Functions, Supabase Storage, or direct browser-to-database connections. A prior read-only Supabase connection was verified; role provisioning and migrations remain pending controlled approval. See [docs/SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md) and the [backup/recovery runbook](./docs/BACKUP_RECOVERY.md).

## Project structure

```text
src/
  assets/       Static brand and interface assets
  components/   Reusable navigation, data, and presentation components
  config/       Navigation and application configuration
  hooks/        Shared React hooks (reserved for expansion)
  layouts/      Shared application layout
  modules/      Feature-oriented module data and workflows
  pages/        Route-level pages
  services/     Frontend API client
  types/        Shared TypeScript domain types
  utils/        Shared utilities (reserved for expansion)
docs/
  ARCHITECTURE.md
  BACKUP_RECOVERY.md
  DATABASE_SCHEMA.md
  DEPLOYMENT.md
  SECURITY.md
  SUPABASE_SETUP.md
```

## Next phase

Microsoft Entra ID, Microsoft Graph, SharePoint and OneDrive adapters remain credential-gated and have not been verified against a live tenant.
