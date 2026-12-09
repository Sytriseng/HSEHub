import { env } from '../config/env.js'
import { log } from '../services/logger.js'
import { databaseErrorCode } from './connection.js'
import { pool } from './pool.js'

async function checkDatabaseConnection(): Promise<void> {
  try {
    const result = await pool.query('SELECT version() AS version')
    log('info', 'Database connection verified', {
      version: result.rows[0]?.version,
      sslMode: env.DATABASE_SSL,
    })
  } catch (error) {
    log('error', 'Database connection check failed', { code: databaseErrorCode(error) })
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

void checkDatabaseConnection()
