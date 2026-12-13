import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runMigrations } from '../database/migrate.js'

const temporaryDirectories: string[] = []

function createMigrationDirectory(
  migrations: Array<[string, string]> = [['001_test_migration.sql', 'SELECT 1;']],
): string {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hsehub-migrations-test-'))
  temporaryDirectories.push(directory)
  for (const [file, sql] of migrations) writeFileSync(path.join(directory, file), sql)
  return directory
}

function createMigrationClient(options: {
  legacyLedger?: boolean
  alreadyApplied?: boolean
  failSql?: boolean
  invalidMigrationRole?: boolean
  schemaOwnerDatabaseCreate?: boolean
} = {}) {
  const query = vi.fn(async (queryText: string) => {
    if (queryText.includes('FROM pg_roles AS migration_role')) {
      const sessionRole = options.invalidMigrationRole ? 'postgres' : 'hsehub_migrator'
      return {
        rows: [{
          session_user: sessionRole,
          current_user: sessionRole,
          rolcanlogin: true,
          rolinherit: false,
          rolsuper: false,
          rolcreatedb: false,
          rolcreaterole: false,
          rolreplication: false,
          rolbypassrls: false,
          can_set_schema_owner: true,
          runtime_group_member: false,
          schema_owner_database_create: Boolean(options.schemaOwnerDatabaseCreate),
        }],
        rowCount: 1,
      }
    }
    if (queryText.includes("namespace.nspname <> 'hsehub_meta'")) {
      return options.legacyLedger
        ? { rows: [{ schema_name: 'public' }], rowCount: 1 }
        : { rows: [], rowCount: 0 }
    }
    if (queryText.includes('pg_get_userbyid(namespace.nspowner)')) {
      return { rows: [{ owner_name: 'hsehub_schema_owner' }], rowCount: 1 }
    }
    if (queryText.includes("relation.relname = 'schema_migrations'")) {
      return { rows: [{ owner_name: 'hsehub_schema_owner' }], rowCount: 1 }
    }
    if (queryText.startsWith('SELECT 1 FROM hsehub_meta.schema_migrations')) {
      return { rows: [], rowCount: options.alreadyApplied ? 1 : 0 }
    }
    if (queryText === 'SELECT 1;' && options.failSql) throw new Error('test migration failure')
    return { rows: [], rowCount: null }
  })

  return { query }
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
  vi.restoreAllMocks()
})

describe('migration runner role separation', () => {
  it('sets the schema owner and uses a private migration ledger with per-file transactions', async () => {
    const client = createMigrationClient()
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    await runMigrations(client, createMigrationDirectory([
      ['002_second_migration.sql', 'SELECT 2;'],
      ['001_first_migration.sql', 'SELECT 1;'],
    ]))

    const statements = client.query.mock.calls.map(([statement]) => statement)
    expect(statements[0]).toContain('session_user')
    expect(statements[0]).toContain("has_database_privilege('hsehub_schema_owner', current_database(), 'CREATE')")
    expect(statements[1]).toBe('SET ROLE hsehub_schema_owner')
    expect(statements[2]).toContain('pg_advisory_lock')
    expect(statements).toContainEqual(expect.stringContaining('CREATE TABLE IF NOT EXISTS hsehub_meta.schema_migrations'))
    expect(statements).toContain('SELECT 1 FROM hsehub_meta.schema_migrations WHERE name = $1')
    expect(statements).toContain('BEGIN')
    expect(statements.indexOf('SELECT 1;')).toBeLessThan(statements.indexOf('SELECT 2;'))
    expect(statements.filter((statement) => statement === 'BEGIN')).toHaveLength(2)
    expect(statements.filter((statement) => statement === 'COMMIT')).toHaveLength(2)
    expect(statements.filter((statement) => statement === 'INSERT INTO hsehub_meta.schema_migrations (name) VALUES ($1)')).toHaveLength(2)
    expect(statements[statements.length - 1]).toContain('pg_advisory_unlock')
    expect(statements.some((statement) => statement === 'SELECT 1 FROM schema_migrations WHERE name = $1')).toBe(false)
    expect(log).toHaveBeenCalledTimes(2)
  })

  it('stops rather than creating a new ledger over legacy migration history', async () => {
    const client = createMigrationClient({ legacyLedger: true })

    await expect(runMigrations(client, createMigrationDirectory())).rejects.toThrow('ledger exists outside hsehub_meta')
    expect(client.query.mock.calls.some(([statement]) => statement.includes('CREATE TABLE IF NOT EXISTS hsehub_meta.schema_migrations'))).toBe(false)
    expect(client.query.mock.calls.at(-1)?.[0]).toContain('pg_advisory_unlock')
  })

  it('refuses to migrate when the connection is not the restricted migration login', async () => {
    const client = createMigrationClient({ invalidMigrationRole: true })

    await expect(runMigrations(client, createMigrationDirectory())).rejects.toThrow('hsehub_migrator role')
    expect(client.query.mock.calls.some(([statement]) => statement === 'SET ROLE hsehub_schema_owner')).toBe(false)
  })

  it('refuses to migrate if the schema owner has database CREATE privilege', async () => {
    const client = createMigrationClient({ schemaOwnerDatabaseCreate: true })

    await expect(runMigrations(client, createMigrationDirectory()))
      .rejects.toThrow('hsehub_schema_owner must not retain database CREATE privilege')
    expect(client.query.mock.calls.some(([statement]) => statement === 'SET ROLE hsehub_schema_owner')).toBe(false)
  })

  it('rolls back a failed migration and releases its advisory lock', async () => {
    const client = createMigrationClient({ failSql: true })

    await expect(runMigrations(client, createMigrationDirectory())).rejects.toThrow('test migration failure')
    const statements = client.query.mock.calls.map(([statement]) => statement)
    expect(statements).toContain('ROLLBACK')
    expect(statements.at(-1)).toContain('pg_advisory_unlock')
    expect(statements).not.toContain('COMMIT')
  })

  it('skips a filename already recorded in the private ledger', async () => {
    const client = createMigrationClient({ alreadyApplied: true })

    await runMigrations(client, createMigrationDirectory())

    const statements = client.query.mock.calls.map(([statement]) => statement)
    expect(statements).not.toContain('BEGIN')
    expect(statements).not.toContain('SELECT 1;')
  })
})
