# Security Notes

## Phase 1

- The application has no authentication, authorization, backend, or durable data store.
- Names, figures, records, activity, and notifications shown in the interface are illustrative demo data. Do not enter real employee, incident, health, or company data.
- The client must not hold secrets. Do not place credentials or private keys in source files or `VITE_*` variables; Vite exposes those variables to browser code.
- The app does not integrate Supabase, Firebase, Microsoft Entra ID, or Microsoft Graph in this phase.
- Production deployment must use HTTPS and appropriate security headers and must not treat a client-side route or visual role label as an access control.

## Phase 2 security work

Before connecting real HSE information, define and review:

- Microsoft Entra ID tenant and application registration, redirect URIs, scopes, token handling, sign-out, and session behavior.
- Server-side authorization and least-privilege access controls for sensitive health, incident, and employee information.
- Microsoft Graph permissions, consent, data minimization, retention, and audit requirements.
- Secure API boundaries, input validation, error handling, logging redaction, and protection against unauthorized data access.
- Data classification, backups, incident response, and applicable privacy/legal obligations.
