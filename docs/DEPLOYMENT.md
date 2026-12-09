# Deployment Notes

HSEHUB is hosting-agnostic. Deployment was not performed for this phase.

## Development

```bash
npm install
npm run dev:server
npm run dev
```

Or run both processes:

```bash
npm run dev:all
```

## Windows development database setup

With Docker Desktop installed, start only the local development PostgreSQL container:

```powershell
cd C:\Users\User\Desktop\HSEHUB
docker compose up -d postgres
docker compose ps
```

Create the backend environment file if it does not exist. This does not overwrite an existing local configuration:

```powershell
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
```

The Compose service uses database `hsehub_dev`, user `hsehub`, host port `5432`, and a development-only password defined in `docker-compose.yml`. The connection URL is loaded by the backend from `server/.env`.

Before applying migrations, verify the running container is the intended local development database:

```powershell
docker compose exec postgres psql -U hsehub -d hsehub_dev -c "SELECT current_database(), current_user;"
```

Only continue when the output is `hsehub_dev` and `hsehub`. Apply migrations:

```powershell
npm run migrate
```

The runner records successful migrations in `schema_migrations`, skips those already applied, and serializes concurrent migration runs. Current migrations are additive/idempotent and do not drop or truncate tables. Verify:

```powershell
docker compose exec postgres psql -U hsehub -d hsehub_dev -c "SELECT name, applied_at FROM schema_migrations ORDER BY name;"
```

Stop the database without deleting data:

```powershell
docker compose stop postgres
```

`docker compose stop postgres` preserves the named volume and local data. Do not use `docker compose down -v`; it deletes the development database volume. Do not point this setup at production data or company SharePoint resources.

## Production preparation

1. Create PostgreSQL or an approved production data adapter.
2. Set `NODE_ENV=production`, `DATABASE_URL`, and a unique 32-character `SESSION_SECRET`.
3. Restrict `CLIENT_ORIGINS` to HTTPS application origins.
4. Apply migrations with `npm run migrate`.
5. Build with `npm run build:all`.
6. Terminate TLS at the approved host and configure secure proxy trust explicitly.

No Microsoft tenant, Graph credentials, SharePoint resources, or real HSE data are configured automatically.
