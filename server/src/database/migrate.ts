import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from './pool.js'

const migrationsDirectory = fileURLToPath(new URL('../../migrations', import.meta.url))

export async function migrate(): Promise<void> {
  const client = await pool.connect()
  let migrationLockAcquired = false
  try {
    await client.query('SELECT pg_advisory_lock($1::bigint)', [7_214_028_005])
    migrationLockAcquired = true
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`)

    const files = (await fs.readdir(migrationsDirectory))
      .filter((file) => /^\d{3}_[a-z0-9_]+\.sql$/i.test(file))
      .sort()

    for (const file of files) {
      const existing = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file])
      if (existing.rowCount) continue

      const sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8')
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      await client.query('COMMIT')
      console.log(JSON.stringify({ level: 'info', message: 'Migration applied', migration: file }))
    }
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error(JSON.stringify({
        level: 'error',
        message: 'Migration rollback failed',
        error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
      }))
    }
    throw error
  } finally {
    try {
      if (migrationLockAcquired) {
        await client.query('SELECT pg_advisory_unlock($1::bigint)', [7_214_028_005])
      }
    } finally {
      client.release()
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate().then(() => pool.end()).catch((error) => {
    console.error(JSON.stringify({ level: 'error', message: 'Migration failed', error: error instanceof Error ? error.message : String(error) }))
    process.exitCode = 1
  })
}
