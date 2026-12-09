# Database Schema

## Development adapter

The default development adapter is PostgreSQL. Configure `DATABASE_URL` in `server/.env`.

## Migration convention

SQL migrations are stored in `server/migrations/`, run in filename order, and recorded in `schema_migrations`. Apply migrations with:

```bash
npm run migrate
```

## Foundation migration 001

- `schema_migrations`: migration audit for the migration runner.
- `audit_events`: immutable application/security action records. Sensitive details must be stored minimally and redacted before logging.

Production structured data may use SharePoint Lists behind an adapter. PostgreSQL and SharePoint schemas must remain semantically equivalent through explicit mapping definitions.
