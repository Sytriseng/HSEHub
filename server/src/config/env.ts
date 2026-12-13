import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { isSupabasePostgresUrl, loadDatabaseCaCertificate } from '../database/connection.js'

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })
}

const backendDirectory = fileURLToPath(new URL('../../', import.meta.url))

function isRuntimeDatabaseUrl(connectionString: string): boolean {
  if (/%(?![0-9a-f]{2})/i.test(connectionString)) return false

  try {
    const url = new URL(connectionString)
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) return false

    const username = decodeURIComponent(url.username)
    decodeURIComponent(url.password)
    return username === 'hsehub_runtime'
  } catch {
    return false
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string()
    .url()
    .refine((value) => /^postgres(?:ql)?:\/\//i.test(value), 'Must be a PostgreSQL URL')
    .refine(isRuntimeDatabaseUrl, 'Must use a valid PostgreSQL URL with the hsehub_runtime login')
    .optional(),
  DATABASE_CA_CERT_PATH: z.preprocess(
    (value) => value === '' ? undefined : value,
    z.string().min(1).optional(),
  ),
  DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
  SESSION_SECRET: z.string().min(32).default('development-only-change-this-secret-before-production'),
  DATA_ADAPTER: z.enum(['postgres', 'sharepoint']).default('postgres'),
  STORAGE_MODE: z.enum(['mock', 'onedrive', 'sharepoint']).default('mock'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  MICROSOFT_TENANT_ID: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_REDIRECT_URI: z.string().url().optional(),
  MICROSOFT_SCOPES: z.string().optional(),
}).superRefine((value, ctx) => {
  if (!value.DATABASE_URL && value.NODE_ENV !== 'test') {
    ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'Required outside the test environment' })
  }
  const usesSupabase = isSupabasePostgresUrl(value.DATABASE_URL)
  if (usesSupabase && !value.DATABASE_CA_CERT_PATH) {
    ctx.addIssue({ code: 'custom', path: ['DATABASE_CA_CERT_PATH'], message: 'Required for Supabase PostgreSQL' })
  }
  if (value.DATABASE_CA_CERT_PATH) {
    try {
      loadDatabaseCaCertificate(path.resolve(backendDirectory, value.DATABASE_CA_CERT_PATH))
    } catch {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_CA_CERT_PATH'], message: 'Must reference a readable, valid PEM CA certificate file' })
    }
  }
  if (value.DATABASE_SSL === 'disable') {
    if (value.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_SSL'], message: 'SSL cannot be disabled in production' })
    }
    for (const [key, connectionString] of [['DATABASE_URL', value.DATABASE_URL]] as const) {
      if (!connectionString) continue
      try {
        const hostname = new URL(connectionString).hostname.toLowerCase()
        if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname)) {
          ctx.addIssue({ code: 'custom', path: [key], message: 'SSL can be disabled only for loopback connections' })
        }
      } catch {
        // URL validation above reports malformed connection strings.
      }
    }
  }
  if (value.NODE_ENV === 'production') {
    if (value.SESSION_SECRET.startsWith('development-only')) ctx.addIssue({ code: 'custom', path: ['SESSION_SECRET'], message: 'Must be changed in production' })
  }
})

export function parseEnvironment(source: NodeJS.ProcessEnv): z.infer<typeof envSchema> & { DATABASE_URL: string } {
  const migrationOnlyVariables = Object.keys(source).filter((key) => key.startsWith('DATABASE_MIGRATION_'))
  if (migrationOnlyVariables.length > 0) {
    throw new Error('Migration-only variables must not be present in the runtime environment')
  }
  const result = envSchema.safeParse(source)
  if (!result.success) {
    const invalidKeys = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'environment')))]
    throw new Error(`Invalid environment configuration: ${invalidKeys.join(', ')}`)
  }
  return {
    ...result.data,
    DATABASE_URL: result.data.DATABASE_URL ?? 'postgresql://test@localhost:5432/hsehub_test',
    DATABASE_CA_CERT_PATH: result.data.DATABASE_CA_CERT_PATH
      ? path.resolve(backendDirectory, result.data.DATABASE_CA_CERT_PATH)
      : undefined,
  }
}

let parsedEnvironment: ReturnType<typeof parseEnvironment>
try {
  parsedEnvironment = parseEnvironment(process.env)
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid environment configuration')
  process.exit(1)
}

export const env = {
  ...parsedEnvironment,
  clientOrigins: parsedEnvironment.CLIENT_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
}
