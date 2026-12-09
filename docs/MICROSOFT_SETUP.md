# Microsoft 365 Setup

Microsoft integration is not currently configured and must not be enabled without authorized tenant access.

## Required approval

Obtain a Microsoft 365 administrator-approved Entra ID app registration and tenant consent.

The application will require separate delegated scopes for sign-in and personal OneDrive or SharePoint access. Never place client secrets or refresh tokens in frontend environment variables.

## Environment placeholders

No tenant ID, client ID, or secret is committed. Configure server-only variables only after approval:

- `MICROSOFT_TENANT_ID`
- `MICROSOFT_CLIENT_ID`
- `MICROSOFT_CLIENT_SECRET`
- `MICROSOFT_REDIRECT_URI`
- `MICROSOFT_SCOPES`

## Development behavior

When Microsoft credentials are unavailable, document storage operates in mock mode. Mock documents must contain only non-sensitive demo data.

## Production

Production SharePoint access must use approved delegated or application permissions according to the security review, authorized sites/document libraries, Graph throttling handling, and tenant consent.
