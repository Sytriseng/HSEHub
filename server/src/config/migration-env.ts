import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import {
  isSupabasePostgresUrl,
  loadDatabaseCaCertificate,
  requireMigrationConnectionString,
} from '../database/connection.js'

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url))

const migrationEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_MIGRATION_URL: z.preprocess(
    (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
    z.string().url().refine((value) => /^postgres(?:ql)?:\/\//i.test(value), 'Must be a PostgreSQL URL'),
  ),
  DATABASE_CA_CERT_PATH: z.preprocess(
    (value) => value === '' ? undefined : value,
    z.string().min(1).optional(),
  ),
  DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
}).superRefine((value, ctx) => {
  if (isSupabasePostgresUrl(value.DATABASE_MIGRATION_URL) && !value.DATABASE_CA_CERT_PATH) {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_CA_CERT_PATH'],
      message: 'Required for Supabase PostgreSQL',
    })
  }
  if (value.DATABASE_CA_CERT_PATH) {
    try {
      loadDatabaseCaCertificate(path.resolve(backendDirectory, value.DATABASE_CA_CERT_PATH))
    } catch {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_CA_CERT_PATH'],
        message: 'Must reference a readable, valid PEM CA certificate file',
      })
    }
  }
  if (value.DATABASE_SSL === 'disable') {
    if (value.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_SSL'], message: 'SSL cannot be disabled in production' })
    }
    try {
      const hostname = new URL(value.DATABASE_MIGRATION_URL).hostname.toLowerCase()
      if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname)) {
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_SSL'],
          message: 'SSL can be disabled only for loopback connections',
        })
      }
    } catch {
      // URL validation above reports malformed connection strings.
    }
  }
})

export function parseMigrationEnvironment(source: NodeJS.ProcessEnv) {
  if (source.DATABASE_URL !== undefined) {
    throw new Error('Runtime credentials must not be present in the migration environment')
  }
  const result = migrationEnvSchema.safeParse(source)
  if (!result.success) {
    const invalidKeys = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'environment')))]
    throw new Error(`Invalid migration environment configuration: ${invalidKeys.join(', ')}`)
  }

  const migrationUrl = requireMigrationConnectionString(result.data.DATABASE_MIGRATION_URL)

  return {
    ...result.data,
    DATABASE_MIGRATION_URL: migrationUrl,
    DATABASE_CA_CERT_PATH: result.data.DATABASE_CA_CERT_PATH
      ? path.resolve(backendDirectory, result.data.DATABASE_CA_CERT_PATH)
      : undefined,
  }
}

export function loadMigrationEnvironment(source: NodeJS.ProcessEnv = process.env) {
  if (source === process.env && process.env.NODE_ENV !== 'test') {
    dotenv.config({ path: path.join(backendDirectory, '.env.migration') })
  }
  return parseMigrationEnvironment(source)
}
