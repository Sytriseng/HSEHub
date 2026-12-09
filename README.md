# HSEHUB

**Integrated Health, Safety & Environment Management System**

HSEHUB is a single-company HSE management platform foundation built with React, Vite, TypeScript, Tailwind CSS, React Router, Lucide, and Recharts. The Phase 1 interface uses clearly labelled illustrative data and does not connect to a backend or identity provider.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Getting started

```bash
npm install
npm run dev
```

Vite prints a local development URL after startup. For a production build:

```bash
npm run build
npm run preview
```

## Phase 1 features

- Responsive enterprise application shell with collapsible desktop sidebar and mobile navigation drawer.
- Dashboard KPI cards, incident and compliance trend charts, compliance by pillar, upcoming expiry records, recent activity, and outstanding corrective actions.
- All dashboard values and sample notifications are labelled as demo data.
- Every sidebar destination has a working route. Non-dashboard modules open a clearly labelled Phase 1 foundation placeholder.
- Search suggestions navigate to matching modules. Dashboard tables provide local text filtering.
- Notification entries can be dismissed or marked read for the current browser session.
- No Supabase, Firebase, Microsoft authentication, or Graph API integration.

## Environment configuration

See [.env.example](./.env.example). No environment variables are required in Phase 1. Do not add credentials to client-side environment variables.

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
  services/     API and integration adapters (reserved for Phase 2)
  types/        Shared TypeScript domain types
  utils/        Shared utilities (reserved for expansion)
docs/
  ARCHITECTURE.md
  SECURITY.md
```

## Next phase

Phase 2 may introduce Microsoft Entra ID sign-in, Microsoft Graph integration, and approved Microsoft ecosystem data services. Those integrations are not present or simulated in this foundation.
