import { pool } from '../database/pool.js'
import type { AuthPrincipal } from '../types/auth.js'
import { sha256 } from './crypto.js'

export async function findSession(sessionId: string): Promise<{ principal: AuthPrincipal; csrfTokenHash: string } | null> {
  const result = await pool.query(`
    SELECT s.csrf_token_hash,
      u.id AS user_id, u.email, u.display_name, u.status, u.role_id,
      u.department_id, u.site_id, r.name AS role_name, r.permissions
    FROM auth_sessions s
    JOIN hse_users u ON u.id = s.user_id
    LEFT JOIN hse_roles r ON r.id = u.role_id
    WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now()
  `, [sessionId])

  if (!result.rows[0]) return null
  const row = result.rows[0]
  return {
    csrfTokenHash: row.csrf_token_hash,
    principal: {
      id: row.user_id,
      email: row.email,
      displayName: row.display_name,
      status: row.status,
      roleId: row.role_id,
      roleName: row.role_name,
      permissions: row.permissions ?? [],
      departmentId: row.department_id,
      siteId: row.site_id,
    },
  }
}

export async function revokeSession(sessionId: string): Promise<void> {
  await pool.query('UPDATE auth_sessions SET revoked_at = now() WHERE id = $1', [sessionId])
}

export function csrfMatches(session: { csrfTokenHash: string }, supplied: string | undefined): boolean {
  return typeof supplied === 'string' && sha256(supplied) === session.csrfTokenHash
}
