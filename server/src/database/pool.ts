import pg from 'pg'
import { env } from '../config/env.js'
import { log } from '../services/logger.js'
import { createDatabasePoolConfig, databaseErrorCode } from './connection.js'

const { Pool } = pg

export const pool = new Pool(createDatabasePoolConfig(env.DATABASE_URL, {
  sslMode: env.DATABASE_SSL,
  nodeEnv: env.NODE_ENV,
  caCertificatePath: env.DATABASE_CA_CERT_PATH,
}))

pool.on('error', (error) => {
  log('error', 'Unexpected PostgreSQL pool error', { code: databaseErrorCode(error) })
})

export async function checkDatabaseQuery(query: () => Promise<unknown>): Promise<boolean> {
  try {
    await query()
    return true
  } catch (error) {
    log('warn', 'Database health check failed', { code: databaseErrorCode(error) })
    return false
  }
}

export function checkDatabase(): Promise<boolean> {
  return checkDatabaseQuery(() => pool.query('SELECT 1'))
}
