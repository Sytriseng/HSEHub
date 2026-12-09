# HSEHUB Architecture

## Phase 1 boundaries

HSEHUB Phase 1 is a client-side interface foundation for a single-company HSE platform. It is built with React and TypeScript, bundled by Vite, styled using Tailwind CSS v4 plus a small application design system, routed with React Router, and visualized with Recharts. Lucide React provides interface icons.

There is no API, persistence layer, identity provider, or production data source in this phase. Dashboard records and notifications are static examples and are explicitly marked as demo data.

## Organization

```text
src/
  assets/       Static assets
  components/   Reusable, accessible UI components
  config/       Application navigation metadata
  hooks/        Shared hooks (reserved)
  layouts/      App shell and shared page layout
  modules/
    dashboard/  Dashboard-specific illustrative data
  pages/        Dashboard, module placeholder, and not-found routes
  services/     Integration boundary (reserved)
  types/        Shared domain and UI types
  utils/        Shared pure helpers (reserved)
```

Navigation entries are defined once in `src/config/navigation.ts`. The same metadata drives the sidebar, module search, and placeholder page lookup so destinations remain consistent. The dashboard is the root route; each other module uses `/modules/:moduleId`. Unknown paths resolve to a not-found page.

The application layout owns responsive sidebar state and provides the common header and footer. Dashboard presentation components are kept separate from its illustrative data. Table filtering and module search are local UI behaviors only; they do not imply server-side search or persistent storage.

## Phase 2 integration seams

- `src/services/` is the intended boundary for typed API clients and Microsoft ecosystem adapters.
- `src/hooks/` can host query and identity-aware hooks when a backend contract is selected.
- `src/types/` will hold shared API/domain models.
- Authentication and authorization should be integrated at the app shell and route boundaries before exposing protected data or actions.

Microsoft Entra ID, Microsoft Graph, data storage, audit logging, and role-based authorization are not implemented in Phase 1.
