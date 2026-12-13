import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg, { type PoolClient } from 'pg'
import { loadMigrationEnvironment } from '../config/migration-env.js'
import { log } from '../services/logger.js'
import { createDatabasePoolConfig, databaseErrorCode } from './connection.js'

const migrationsDirectory = fileURLToPath(new URL('../../migrations', import.meta.url))
const { Pool } = pg
const migrationLockId = 7_214_028_005

interface MigrationRoleRow extends Record<string, unknown> {
  session_user: string
  current_user: string
  rolcanlogin: boolean
  rolinherit: boolean
  rolsuper: boolean
  rolcreatedb: boolean
  rolcreaterole: boolean
  rolreplication: boolean
  rolbypassrls: boolean
  can_set_schema_owner: boolean
  runtime_group_member: boolean
  schema_owner_database_create: boolean
}

interface MigrationClient {
  query(
    queryText: string,
    values?: unknown[],
  ): Promise<{ rows: Array<Record<string, unknown>>; rowCount: number | null }>
}

function isMigrationRoleRow(row: Record<string, unknown> | undefined): row is MigrationRoleRow {
  if (!row) return false
  return typeof row.session_user === 'string'
    && typeof row.current_user === 'string'
    && typeof row.rolcanlogin === 'boolean'
    && typeof row.rolinherit === 'boolean'
    && typeof row.rolsuper === 'boolean'
    && typeof row.rolcreatedb === 'boolean'
    && typeof row.rolcreaterole === 'boolean'
    && typeof row.rolreplication === 'boolean'
    && typeof row.rolbypassrls === 'boolean'
    && typeof row.can_set_schema_owner === 'boolean'
    && typeof row.runtime_group_member === 'boolean'
    && typeof row.schema_owner_database_create === 'boolean'
}

export async function runMigrations(client: MigrationClient, directory = migrationsDirectory): Promise<void> {
  const migrationRole = await client.query(`
    SELECT session_user,
      current_user,
      migration_role.rolcanlogin,
      migration_role.rolinherit,
      migration_role.rolsuper,
      migration_role.rolcreatedb,
      migration_role.rolcreaterole,
      migration_role.rolreplication,
      migration_role.rolbypassrls,
      pg_has_role(session_user, 'hsehub_schema_owner', 'SET') AS can_set_schema_owner,
      pg_has_role(session_user, 'hsehub_runtime_privs', 'MEMBER') AS runtime_group_member,
      has_database_privilege('hsehub_schema_owner', current_database(), 'CREATE') AS schema_owner_database_create
    FROM pg_roles AS migration_role
    WHERE migration_role.rolname = session_user
  `)
  const login = migrationRole.rows[0]
  if (!isMigrationRoleRow(login)
    || login.session_user !== 'hsehub_migrator'
    || login.current_user !== 'hsehub_migrator'
    || !login.rolcanlogin
    || login.rolinherit
    || login.rolsuper
    || login.rolcreatedb
    || login.rolcreaterole
    || login.rolreplication
    || login.rolbypassrls
    || !login.can_set_schema_owner
    || login.runtime_group_member) {
    throw new Error('Migration connection must authenticate as the restricted hsehub_migrator role')
  }
  if (login.schema_owner_database_create) {
    throw new Error('hsehub_schema_owner must not retain database CREATE privilege')
  }

  await client.query('SET ROLE hsehub_schema_owner')
  await client.query('SELECT pg_advisory_lock($1::bigint)', [migrationLockId])

  try {
    const metadataSchema = await client.query(`
      SELECT pg_get_userbyid(namespace.nspowner) AS owner_name
      FROM pg_namespace AS namespace
      WHERE namespace.nspname = 'hsehub_meta'
    `)
    if (metadataSchema.rows[0]?.owner_name !== 'hsehub_schema_owner') {
      throw new Error('hsehub_meta must exist and be owned by hsehub_schema_owner')
    }

    const legacyLedgers = await client.query(`
      SELECT namespace.nspname AS schema_name
      FROM pg_class AS relation
      JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
      WHERE relation.relname = 'schema_migrations'
        AND namespace.nspname <> 'hsehub_meta'
    `)
    if (legacyLedgers.rowCount) {
      throw new Error('A migration ledger exists outside hsehub_meta; reconcile migration history before continuing')
    }

    await client.query(`CREATE TABLE IF NOT EXISTS hsehub_meta.schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`)

    const ledgerOwner = await client.query(`
      SELECT table_owner.rolname AS owner_name
      FROM pg_class AS relation
      JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
      JOIN pg_roles AS table_owner ON table_owner.oid = relation.relowner
      WHERE namespace.nspname = 'hsehub_meta'
        AND relation.relname = 'schema_migrations'
        AND relation.relkind = 'r'
    `)
    if (ledgerOwner.rows[0]?.owner_name !== 'hsehub_schema_owner') {
      throw new Error('hsehub_meta.schema_migrations must be owned by hsehub_schema_owner')
    }

    const files = (await fs.readdir(directory))
      .filter((file) => /^\d{3}_[a-z0-9_]+\.sql$/i.test(file))
      .sort()

    for (const file of files) {
      const existing = await client.query(
        'SELECT 1 FROM hsehub_meta.schema_migrations WHERE name = $1',
        [file],
      )
      if (existing.rowCount) continue

      const sql = await fs.readFile(path.join(directory, file), 'utf8')
      await client.query('BEGIN')
      try {
        await client.query(sql)
        await client.query('INSERT INTO hsehub_meta.schema_migrations (name) VALUES ($1)', [file])
        await client.query('COMMIT')
        console.log(JSON.stringify({ level: 'info', message: 'Migration applied', migration: file }))
      } catch (error) {
        try {
          await client.query('ROLLBACK')
        } catch (rollbackError) {
          log('error', 'Migration rollback failed', { code: databaseErrorCode(rollbackError) })
        }
        throw error
      }
    }
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock($1::bigint)', [migrationLockId])
    } catch (error) {
      log('error', 'Migration advisory lock release failed', { code: databaseErrorCode(error) })
    }
  }
}

export async function migrate(): Promise<void> {
  const migrationEnv = loadMigrationEnvironment()
  const migrationPool = new Pool(createDatabasePoolConfig(migrationEnv.DATABASE_MIGRATION_URL, {
    sslMode: migrationEnv.DATABASE_SSL,
    nodeEnv: migrationEnv.NODE_ENV,
    max: 1,
    caCertificatePath: migrationEnv.DATABASE_CA_CERT_PATH,
  }))
  migrationPool.on('error', (error) => {
    log('error', 'Unexpected PostgreSQL migration pool error', { code: databaseErrorCode(error) })
  })

  let client: PoolClient | undefined
  try {
    client = await migrationPool.connect()
    await runMigrations(client)
  } finally {
    if (client) {
      client.release()
    }
    await migrationPool.end()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate().catch((error) => {
    console.error(JSON.stringify({ level: 'error', message: 'Migration failed', code: databaseErrorCode(error) }))
    process.exitCode = 1
  })
}
