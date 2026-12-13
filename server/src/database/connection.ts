import { X509Certificate } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { PoolConfig } from 'pg'

export type DatabaseSslMode = 'require' | 'disable'
export type SupabaseConnectionMode = 'direct' | 'session' | 'transaction' | 'postgres'

const secureSslModes = new Set(['require', 'verify-ca', 'verify-full'])
const sslCertificateOptions = ['sslcert', 'sslkey', 'sslrootcert', 'sslpassword']

export const databasePoolDefaults = {
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
} as const

export function isSupabasePostgresUrl(connectionString: string | undefined): boolean {
  if (!connectionString) return false
  try {
    const hostname = new URL(connectionString).hostname.toLowerCase()
    return hostname.endsWith('.pooler.supabase.com') || hostname.endsWith('.supabase.co')
  } catch {
    return false
  }
}

export function loadDatabaseCaCertificate(certificatePath: string): string {
  let pem: string
  try {
    pem = readFileSync(certificatePath, 'utf8')
  } catch {
    throw new Error('DATABASE_CA_CERT_PATH could not be read')
  }

  const certificateBlocks = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)
  const remainingPem = certificateBlocks ? pem.replace(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g, '').trim() : pem.trim()
  if (!certificateBlocks?.length || remainingPem) {
    throw new Error('DATABASE_CA_CERT_PATH must contain a PEM CA certificate')
  }

  let hasSelfSignedRoot = false
  try {
    for (const block of certificateBlocks) {
      const certificate = new X509Certificate(block)
      const now = Date.now()
      if (!certificate.ca || Date.parse(certificate.validFrom) > now || Date.parse(certificate.validTo) < now) {
        throw new Error('Invalid CA certificate')
      }
      if (certificate.subject === certificate.issuer && certificate.verify(certificate.publicKey)) {
        hasSelfSignedRoot = true
      }
    }
  } catch {
    throw new Error('DATABASE_CA_CERT_PATH must contain valid, current CA certificates')
  }

  if (!hasSelfSignedRoot) {
    throw new Error('DATABASE_CA_CERT_PATH must include a valid self-signed root CA')
  }
  return pem
}

export function parsePostgresUrl(connectionString: string | undefined): URL {
  if (!connectionString?.trim()) {
    throw new Error('DATABASE_URL is required')
  }

  let url: URL
  try {
    url = new URL(connectionString)
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL')
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username) {
    throw new Error('DATABASE_URL must include a PostgreSQL scheme, host, and username')
  }

  const sslMode = url.searchParams.get('sslmode')?.toLowerCase()
  if (sslMode && !secureSslModes.has(sslMode)) {
    throw new Error('DATABASE_URL must not request an insecure SSL mode')
  }
  if (sslCertificateOptions.some((option) => url.searchParams.has(option))) {
    throw new Error('SSL certificate file options in DATABASE_URL are not supported')
  }
  if (url.searchParams.has('ssl')) {
    throw new Error('Use DATABASE_SSL instead of an ssl query parameter')
  }

  url.searchParams.delete('sslmode')
  return url
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1'
}

export function createDatabasePoolConfig(
  connectionString: string | undefined,
  options: { sslMode: DatabaseSslMode; nodeEnv: string; max?: number; caCertificatePath?: string },
): PoolConfig {
  const url = parsePostgresUrl(connectionString)
  const localHost = isLoopbackHost(url.hostname)

  if (options.sslMode === 'disable' && (options.nodeEnv === 'production' || !localHost)) {
    throw new Error('Disabling database SSL is allowed only for a local development database')
  }

  const supabaseUrl = isSupabasePostgresUrl(url.toString())
  if (supabaseUrl && !options.caCertificatePath) {
    throw new Error('Supabase PostgreSQL requires DATABASE_CA_CERT_PATH from the project dashboard')
  }
  const ca = options.caCertificatePath ? loadDatabaseCaCertificate(path.resolve(options.caCertificatePath)) : undefined

  return {
    connectionString: url.toString(),
    max: options.max ?? databasePoolDefaults.max,
    idleTimeoutMillis: databasePoolDefaults.idleTimeoutMillis,
    connectionTimeoutMillis: databasePoolDefaults.connectionTimeoutMillis,
    keepAlive: true,
    ssl: options.sslMode === 'disable' ? false : { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
  }
}

export function getSupabaseConnectionMode(connectionString: string): SupabaseConnectionMode {
  const url = parsePostgresUrl(connectionString)
  if (!url.hostname.endsWith('.pooler.supabase.com')) return url.hostname.endsWith('.supabase.co') ? 'direct' : 'postgres'
  return url.port === '6543' ? 'transaction' : 'session'
}

export function requireMigrationConnectionString(migrationUrl: string | undefined): string {
  const selected = migrationUrl?.trim()
  if (!selected) {
    throw new Error('DATABASE_MIGRATION_URL is required; migrations never use DATABASE_URL')
  }
  if (/%(?![0-9a-f]{2})/i.test(selected)) {
    throw new Error('DATABASE_MIGRATION_URL must use valid URL encoding')
  }
  const url = parsePostgresUrl(selected)
  let username: string
  try {
    username = decodeURIComponent(url.username)
    decodeURIComponent(url.password)
  } catch {
    throw new Error('DATABASE_MIGRATION_URL must use valid URL-encoded credentials')
  }
  if (username !== 'hsehub_migrator') {
    throw new Error('DATABASE_MIGRATION_URL must use the hsehub_migrator login')
  }
  const mode = getSupabaseConnectionMode(selected)
  if (mode === 'transaction') {
    throw new Error('Migrations require a direct or session-pooled DATABASE_MIGRATION_URL')
  }
  return selected
}

export function databaseErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined
  const code = error.code
  return typeof code === 'string' && /^[A-Z0-9_]{2,32}$/.test(code) ? code : undefined
}
