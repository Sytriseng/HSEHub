import { X509Certificate } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { rootCertificates } from 'node:tls'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseEnvironment } from '../config/env.js'
import { parseMigrationEnvironment } from '../config/migration-env.js'
import { checkDatabaseQuery } from '../database/pool.js'
import {
  createDatabasePoolConfig,
  databaseErrorCode,
  databasePoolDefaults,
  getSupabaseConnectionMode,
  parsePostgresUrl,
  requireMigrationConnectionString,
} from '../database/connection.js'
import { log } from '../services/logger.js'
import { errorHandler } from '../middleware/error.js'

const supabaseSessionUrl = 'postgresql://hsehub_migrator:placeholder@aws-1-region.pooler.supabase.com:5432/postgres?sslmode=require'
const supabaseTransactionUrl = 'postgresql://hsehub_migrator:placeholder@aws-1-region.pooler.supabase.com:6543/postgres?sslmode=require'
const supabaseDirectUrl = 'postgresql://postgres:placeholder@db.ref.supabase.co:5432/postgres?sslmode=require'
const supabaseRuntimeDirectUrl = 'postgresql://hsehub_runtime:placeholder@db.ref.supabase.co:5432/postgres?sslmode=require'
const supabaseMigrationDirectUrl = 'postgresql://hsehub_migrator:placeholder@db.ref.supabase.co:5432/postgres?sslmode=require'
const testRootCertificate = rootCertificates.find((pem) => {
  try {
    const certificate = new X509Certificate(pem)
    return certificate.ca && certificate.subject === certificate.issuer && certificate.verify(certificate.publicKey)
  } catch {
    return false
  }
})
const temporaryDirectories: string[] = []

function createCaFile(content = testRootCertificate): string {
  if (!content) throw new Error('No bundled root CA is available for database configuration tests')
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hsehub-ca-test-'))
  temporaryDirectories.push(directory)
  const certificatePath = path.join(directory, 'ca.pem')
  writeFileSync(certificatePath, content)
  return certificatePath
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
  vi.restoreAllMocks()
})

describe('database environment validation', () => {
  it('requires DATABASE_URL outside tests without including credentials in errors', () => {
    expect(() => parseEnvironment({
      NODE_ENV: 'development',
      SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
    })).toThrow('DATABASE_URL')
  })

  it.each(['DATABASE_MIGRATION_URL', 'DATABASE_MIGRATION_CA_CERT_PATH'])(
    'rejects migration-only variable %s in the Express runtime environment',
    (migrationVariable) => {
      expect(() => parseEnvironment({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://runtime:placeholder@localhost:5432/hsehub',
        [migrationVariable]: migrationVariable.endsWith('_URL') ? supabaseSessionUrl : 'unused',
        SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
      })).toThrow('Migration-only variables must not be present')
    },
  )

  it('does not use a migration URL as the runtime database URL', () => {
    expect(() => parseEnvironment({
      NODE_ENV: 'development',
      DATABASE_MIGRATION_URL: supabaseSessionUrl,
      SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
    })).toThrow('Migration-only variables must not be present')
  })

  it('accepts only hsehub_runtime and safely decodes URL-encoded credentials', () => {
    const encodedRuntimeUrl = 'postgresql://hsehub%5Fruntime:p%40ssword@localhost:5432/hsehub'
    const parsed = parseEnvironment({
      NODE_ENV: 'development',
      DATABASE_URL: encodedRuntimeUrl,
      SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
    })

    expect(parsed.DATABASE_URL).toBe(encodedRuntimeUrl)
  })

  it.each(['postgres', 'hsehub_migrator', 'hsehub_schema_owner', 'runtime', '%70ostgres'])(
    'rejects the %s login for the Express runtime',
    (username) => {
      const error = (() => {
        try {
          parseEnvironment({
            NODE_ENV: 'development',
            DATABASE_URL: `postgresql://${username}:do-not-log@localhost:5432/hsehub`,
            SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
          })
        } catch (caught) {
          return caught
        }
        throw new Error('Expected invalid runtime database username to be rejected')
      })()

      expect(error).toBeInstanceOf(Error)
      const message = error instanceof Error ? error.message : String(error)
      expect(message).toContain('DATABASE_URL')
      expect(message).not.toContain('do-not-log')
    },
  )

  it.each([
    'postgresql://hsehub%ZZ_runtime:secret@localhost:5432/hsehub',
    'postgresql://hsehub_runtime:secret%ZZ@localhost:5432/hsehub',
    'postgresql://hsehub_runtime:secret@localhost/%ZZ',
    'postgresql:///hsehub',
    'postgresql://hsehub_runtime:secret@localhost:invalid/hsehub',
  ])('rejects malformed or incomplete runtime PostgreSQL URLs without exposing credentials', (connectionString) => {
    const error = (() => {
      try {
        parseEnvironment({
          NODE_ENV: 'development',
          DATABASE_URL: connectionString,
          SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
        })
      } catch (caught) {
        return caught
      }
      throw new Error('Expected malformed runtime database URL to be rejected')
    })()

    expect(error).toBeInstanceOf(Error)
    const message = error instanceof Error ? error.message : String(error)
    expect(message).toContain('DATABASE_URL')
    expect(message).not.toContain('secret')
  })

  it('rejects invalid and non-PostgreSQL connection URLs', () => {
    expect(() => parseEnvironment({
      NODE_ENV: 'development',
      DATABASE_URL: 'not-a-url',
      SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
    })).toThrow('DATABASE_URL')
    expect(() => parsePostgresUrl('https://example.test/database')).toThrow('PostgreSQL')
    expect(() => parsePostgresUrl(undefined)).toThrow('required')
  })

  it('accepts a Supabase URL with secure sslmode and requires SSL by default', () => {
    const caPath = createCaFile()
    const parsed = parseEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: supabaseRuntimeDirectUrl,
      DATABASE_CA_CERT_PATH: caPath,
      SESSION_SECRET: 'production-session-secret-with-more-than-32-characters',
    })
    expect(parsed.DATABASE_SSL).toBe('require')
    expect(parsed.DATABASE_URL).toBe(supabaseRuntimeDirectUrl)
    expect(parsed.DATABASE_CA_CERT_PATH).toBe(path.resolve(caPath))
  })

  it('requires a valid CA file for Supabase URLs without exposing its path', () => {
    const baseEnvironment = {
      NODE_ENV: 'development',
      DATABASE_URL: supabaseRuntimeDirectUrl,
      SESSION_SECRET: 'test-session-secret-with-more-than-32-characters',
    }

    expect(() => parseEnvironment(baseEnvironment)).toThrow('DATABASE_CA_CERT_PATH')
    expect(() => parseEnvironment({ ...baseEnvironment, DATABASE_CA_CERT_PATH: createCaFile('not a certificate') }))
      .toThrow('DATABASE_CA_CERT_PATH')
  })

  it('requires separate migration credentials and never falls back to DATABASE_URL', () => {
    const caPath = createCaFile()
    expect(() => parseMigrationEnvironment({
      NODE_ENV: 'development',
      DATABASE_CA_CERT_PATH: caPath,
    })).toThrow('DATABASE_MIGRATION_URL')
    expect(() => parseMigrationEnvironment({
      NODE_ENV: 'development',
      DATABASE_URL: supabaseSessionUrl,
      DATABASE_CA_CERT_PATH: caPath,
    })).toThrow('Runtime credentials must not be present')
    expect(() => parseMigrationEnvironment({
      NODE_ENV: 'development',
      DATABASE_MIGRATION_URL: supabaseTransactionUrl,
      DATABASE_CA_CERT_PATH: caPath,
    })).toThrow('direct or session-pooled')
  })

  it('accepts a verified session-pooler migration URL separately from runtime settings', () => {
    const caPath = createCaFile()
    const parsed = parseMigrationEnvironment({
      NODE_ENV: 'production',
      DATABASE_MIGRATION_URL: supabaseSessionUrl,
      DATABASE_CA_CERT_PATH: caPath,
    })
    expect(parsed.DATABASE_MIGRATION_URL).toBe(supabaseSessionUrl)
    expect(parsed.DATABASE_SSL).toBe('require')
    expect(parsed.DATABASE_CA_CERT_PATH).toBe(path.resolve(caPath))
  })

  it('accepts only the hsehub_migrator login before any migration connection is opened', () => {
    const encodedUsername = 'postgresql://hsehub%5Fmigrator:placeholder@localhost:5432/hsehub'
    expect(requireMigrationConnectionString(encodedUsername)).toBe(encodedUsername)

    for (const username of ['postgres', 'hsehub_runtime', 'hsehub_schema_owner']) {
      expect(() => requireMigrationConnectionString(
        `postgresql://${username}:do-not-log@localhost:5432/hsehub`,
      )).toThrow('hsehub_migrator')
    }

    expect(() => requireMigrationConnectionString(
      'postgresql://hsehub_migrator:secret%ZZ@localhost:5432/hsehub',
    )).toThrow('valid URL encoding')

    let error: unknown
    try {
      parseMigrationEnvironment({
        NODE_ENV: 'development',
        DATABASE_MIGRATION_URL: 'postgresql://postgres:do-not-log@localhost:5432/hsehub',
      })
    } catch (caught) {
      error = caught
    }
    expect(error).toBeInstanceOf(Error)
    const message = error instanceof Error ? error.message : String(error)
    expect(message).toContain('hsehub_migrator')
    expect(message).not.toContain('do-not-log')
  })

  it('rejects runtime credentials in the migration environment', () => {
    const caPath = createCaFile()
    expect(() => parseMigrationEnvironment({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://runtime:placeholder@localhost:5432/hsehub',
      DATABASE_MIGRATION_URL: supabaseSessionUrl,
      DATABASE_CA_CERT_PATH: caPath,
    })).toThrow('Runtime credentials must not be present')
  })

  it('rejects a blank runtime URL variable in the migration environment', () => {
    const caPath = createCaFile()
    expect(() => parseMigrationEnvironment({
      NODE_ENV: 'development',
      DATABASE_URL: '',
      DATABASE_MIGRATION_URL: supabaseSessionUrl,
      DATABASE_CA_CERT_PATH: caPath,
    })).toThrow('Runtime credentials must not be present')
  })
})

describe('PostgreSQL pool and Supabase URL configuration', () => {
  it('uses the configured CA while enforcing certificate verification in pg', () => {
    const caPath = createCaFile()
    const config = createDatabasePoolConfig(supabaseTransactionUrl, {
      sslMode: 'require',
      nodeEnv: 'production',
      caCertificatePath: caPath,
    })
    expect(config.connectionString).not.toContain('sslmode')
    expect(config.ssl).toMatchObject({
      rejectUnauthorized: true,
      ca: expect.stringContaining('BEGIN CERTIFICATE'),
    })
    expect(config.max).toBe(databasePoolDefaults.max)
    expect(config.idleTimeoutMillis).toBe(30_000)
    expect(config.connectionTimeoutMillis).toBe(5_000)
    expect(config.keepAlive).toBe(true)
  })

  it('requires a trusted CA file for Supabase pooler connections', () => {
    expect(() => createDatabasePoolConfig(supabaseTransactionUrl, {
      sslMode: 'require',
      nodeEnv: 'production',
    })).toThrow('DATABASE_CA_CERT_PATH')
  })

  it('allows disabling SSL only for a loopback non-production database', () => {
    const local = createDatabasePoolConfig('postgresql://user:password@localhost:5432/hsehub', {
      sslMode: 'disable',
      nodeEnv: 'development',
    })
    expect(local.ssl).toBe(false)
    expect(() => createDatabasePoolConfig(supabaseDirectUrl, { sslMode: 'disable', nodeEnv: 'development' }))
      .toThrow('local development')
    expect(() => createDatabasePoolConfig('postgresql://user:password@localhost:5432/hsehub', {
      sslMode: 'disable',
      nodeEnv: 'production',
    })).toThrow('local development')
  })

  it('rejects insecure SSL URL options rather than silently accepting them', () => {
    expect(() => parsePostgresUrl('postgresql://user@db.example.test/postgres?sslmode=disable'))
      .toThrow('insecure SSL')
    expect(() => parsePostgresUrl('postgresql://user@db.example.test/postgres?sslrootcert=ca.pem'))
      .toThrow('certificate file options')
  })

  it('distinguishes direct, session-pooler, and transaction-pooler URLs', () => {
    expect(getSupabaseConnectionMode(supabaseDirectUrl)).toBe('direct')
    expect(getSupabaseConnectionMode(supabaseSessionUrl)).toBe('session')
    expect(getSupabaseConnectionMode(supabaseTransactionUrl)).toBe('transaction')
  })

  it('requires a dedicated migration URL and rejects transaction pooling for migrations', () => {
    expect(requireMigrationConnectionString(supabaseSessionUrl)).toBe(supabaseSessionUrl)
    expect(requireMigrationConnectionString(supabaseMigrationDirectUrl)).toBe(supabaseMigrationDirectUrl)
    expect(() => requireMigrationConnectionString(undefined)).toThrow('DATABASE_MIGRATION_URL is required')
    expect(() => requireMigrationConnectionString(supabaseTransactionUrl))
      .toThrow('direct or session-pooled')
    expect(() => requireMigrationConnectionString(supabaseDirectUrl)).toThrow('hsehub_migrator')
  })
})

describe('database errors and secret-safe logging', () => {
  it('logs only safe error codes for failed health checks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await checkDatabaseQuery(async () => {
      throw Object.assign(new Error('failed for postgresql://user:do-not-log@host/postgres'), { code: 'ECONNREFUSED' })
    })

    expect(result).toBe(false)
    expect(warn.mock.calls.flat().join(' ')).toContain('ECONNREFUSED')
    expect(warn.mock.calls.flat().join(' ')).not.toContain('do-not-log')
  })

  it('redacts database URLs and connection strings from structured logs', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    log('info', 'Redaction test', {
      DATABASE_URL: 'postgresql://user:do-not-log@host/postgres',
      connectionString: 'another-do-not-log-value',
    })

    const output = info.mock.calls.flat().join(' ')
    expect(output).not.toContain('do-not-log')
    expect(output).toContain('[REDACTED]')
  })

  it('extracts safe database error codes without exposing messages', () => {
    expect(databaseErrorCode(Object.assign(new Error('contains a credential'), { code: '08006' }))).toBe('08006')
    expect(databaseErrorCode(new Error('contains a credential'))).toBeUndefined()
  })

  it('does not log raw unhandled database error messages', () => {
    const errorOutput = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() }
    const error = Object.assign(new Error('failed for postgresql://user:do-not-log@host/postgres'), { code: 'ECONNREFUSED' })

    errorHandler(error, { method: 'GET', path: '/api/v1/test' } as never, response as never, vi.fn())

    const output = errorOutput.mock.calls.flat().join(' ')
    expect(output).toContain('ECONNREFUSED')
    expect(output).not.toContain('do-not-log')
    expect(response.status).toHaveBeenCalledWith(500)
  })
})
