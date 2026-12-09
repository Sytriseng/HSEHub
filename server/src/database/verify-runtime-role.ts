import { log } from '../services/logger.js'
import { databaseErrorCode } from './connection.js'
import { pool } from './pool.js'
import { assertRuntimeRolePrivileges, RuntimeRoleCheckError } from './runtime-role-check.js'

async function verifyRuntimeRole(): Promise<void> {
  try {
    await assertRuntimeRolePrivileges(pool)
    log('info', 'Runtime database role verified')
  } catch (error) {
    log('error', 'Runtime database role verification failed', {
      code: databaseErrorCode(error) ?? 'RUNTIME_ROLE_CHECK_FAILED',
      ...(error instanceof RuntimeRoleCheckError ? { reason: error.message } : {}),
    })
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

void verifyRuntimeRole()
