import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { requireAuth, requireCsrf, requirePermission } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import { AppError } from '../middleware/error.js'

const router = Router()

router.use(requireAuth)

function isGloballyPrivileged(req: Parameters<typeof requireAuth>[0]): boolean {
  return req.auth?.permissions.includes('*') === true
}

function assertDepartmentTarget(req: Parameters<typeof requireAuth>[0], targetDepartmentId: unknown): void {
  if (isGloballyPrivileged(req)) return
  if (!req.auth?.departmentId) {
    throw new AppError(403, 'Department assignment required', 'DEPARTMENT_RESTRICTED')
  }
  if (targetDepartmentId !== req.auth.departmentId) {
    throw new AppError(403, 'Department access denied', 'DEPARTMENT_RESTRICTED')
  }
}

router.get('/', requirePermission('users.read'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1))
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)))
  const offset = (page - 1) * limit
  const search = String(req.query.search ?? '').trim()
  const departmentId = req.query.departmentId ? String(req.query.departmentId) : null

  let where = ' WHERE 1=1 '
  const params: unknown[] = []
  if (search) {
    params.push(`%${search}%`)
    where += ` AND (u.email ILIKE $${params.length} OR u.display_name ILIKE $${params.length}) `
  }
  if (departmentId) {
    params.push(departmentId)
    where += ` AND u.department_id=$${params.length} `
  }
  if (!req.auth?.permissions.includes('*') && !req.auth?.permissions.includes('users.manage') && req.auth?.departmentId) {
    params.push(req.auth.departmentId)
    where += ` AND u.department_id=$${params.length} `
  }

  const count = await pool.query(`SELECT count(*)::int AS total FROM hse_users u${where}`, params)
  params.push(limit, offset)
  const result = await pool.query(`SELECT u.id,u.email,u.display_name,u.status,u.email_verified,u.department_id,u.site_id,u.role_id,r.name role_name
    FROM hse_users u LEFT JOIN hse_roles r ON r.id=u.role_id${where}
    ORDER BY u.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params)
  res.json({ success: true, data: result.rows, pagination: { page, limit, total: count.rows[0].total } })
})

const statusSchema = z.object({ status: z.enum(['APPROVED','REJECTED','SUSPENDED']) })
router.patch('/:id/status', requirePermission('users.approve'), requireCsrf, validateBody(statusSchema), async (req, res) => {
  const id = z.string().uuid().parse(req.params.id)
  const target = await pool.query('SELECT id,email,status,department_id FROM hse_users WHERE id=$1', [id])
  if (!target.rows[0]) throw new AppError(404, 'User not found', 'NOT_FOUND')
  assertDepartmentTarget(req, target.rows[0].department_id)
  const status = req.body.status as 'APPROVED'|'REJECTED'|'SUSPENDED'
  await pool.query('UPDATE hse_users SET status=$1,updated_at=now() WHERE id=$2', [status, id])
  if (status !== 'APPROVED') await pool.query('UPDATE auth_sessions SET revoked_at=now() WHERE user_id=$1', [id])
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id,details,ip_address,user_agent)
    VALUES($1,'users.status_changed','user',$2,$3,$4,$5)`, [req.auth?.id, id, JSON.stringify({ status, targetEmail: target.rows[0].email }), req.ip, req.get('user-agent')])
  res.json({ success: true })
})

const assignmentSchema = z.object({ roleId: z.string().uuid(), departmentId: z.string().uuid().nullable().optional(), siteId: z.string().uuid().nullable().optional() })
router.patch('/:id/assignment', requirePermission('users.manage'), requireCsrf, validateBody(assignmentSchema), async (req, res) => {
  const id = z.string().uuid().parse(req.params.id)
  const target = await pool.query('SELECT id,department_id FROM hse_users WHERE id=$1', [id])
  if (!target.rows[0]) throw new AppError(404, 'User not found', 'NOT_FOUND')
  assertDepartmentTarget(req, target.rows[0].department_id)
  const role = await pool.query('SELECT id,name FROM hse_roles WHERE id=$1', [req.body.roleId])
  if (!role.rows[0]) throw new AppError(400, 'Role not found', 'INVALID_ROLE')
  if (!isGloballyPrivileged(req) && req.auth?.departmentId) {
    if (req.body.departmentId !== undefined && req.body.departmentId !== req.auth.departmentId) {
      throw new AppError(403, 'Department assignment denied', 'DEPARTMENT_RESTRICTED')
    }
  }
  const effectiveDepartmentId = isGloballyPrivileged(req)
    ? (req.body.departmentId ?? null)
    : req.auth?.departmentId ?? null
  if (role.rows[0].name === 'System Administrator' && req.auth?.roleName !== 'System Administrator') {
    throw new AppError(403, 'Only a System Administrator may assign the System Administrator role', 'PRIVILEGED_ROLE_ASSIGNMENT')
  }
  if (id === req.auth?.id && role.rows[0].name === 'System Administrator') {
    throw new AppError(403, 'Self-promotion is not permitted', 'SELF_ROLE_ASSIGNMENT')
  }
  await pool.query(`UPDATE hse_users SET role_id=$1,department_id=$2,site_id=$3,updated_at=now() WHERE id=$4`, [req.body.roleId, effectiveDepartmentId, req.body.siteId ?? null, id])
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id,details,ip_address,user_agent)
    VALUES($1,'users.assignment_changed','user',$2,$3,$4,$5)`, [req.auth?.id, id, JSON.stringify({ role: role.rows[0].name, departmentId: req.body.departmentId ?? null, siteId: req.body.siteId ?? null }), req.ip, req.get('user-agent')])
  res.json({ success: true })
})

router.get('/roles/list', requirePermission('users.read'), async (_req, res) => {
  const result = await pool.query('SELECT id,name,permissions FROM hse_roles ORDER BY name')
  res.json({ success: true, data: result.rows })
})

export default router
