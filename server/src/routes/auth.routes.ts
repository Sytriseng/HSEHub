import { Router } from 'express'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { pool } from '../database/pool.js'
import { env } from '../config/env.js'
import { validateBody } from '../middleware/validate.js'
import { AppError } from '../middleware/error.js'
import { hashPassword, verifyPassword, randomToken, sha256 } from '../auth/crypto.js'
import { revokeSession } from '../auth/service.js'
import { requireAuth, requireCsrf, SESSION_COOKIE, CSRF_COOKIE } from '../middleware/auth.js'

const router = Router()

const registerSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(12).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/),
  displayName: z.string().trim().min(2).max(100),
  departmentId: z.string().uuid().optional(),
  siteId: z.string().uuid().optional(),
})

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) })

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' } })

function cookieOptions() {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/' }
}

async function createSession(userId: string, reqIp: string | undefined, userAgent: string | undefined) {
  const sessionId = randomToken(32)
  const csrfToken = randomToken(32)
  await pool.query(`INSERT INTO auth_sessions (id,user_id,csrf_token_hash,expires_at,ip_address,user_agent)
    VALUES ($1,$2,$3,now() + interval '12 hours',$4,$5)`, [sessionId, userId, sha256(csrfToken), reqIp, userAgent])
  return { sessionId, csrfToken }
}

router.post('/register', validateBody(registerSchema), async (req, res) => {
  const body = req.body as z.infer<typeof registerSchema>
  const existing = await pool.query('SELECT id FROM hse_users WHERE email = $1', [body.email])
  if (existing.rowCount) throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS')

  const passwordHash = await hashPassword(body.password)
  const result = await pool.query(`INSERT INTO hse_users
    (email,display_name,password_hash,status,email_verified,department_id,site_id)
    VALUES ($1,$2,$3,'PENDING',false,$4,$5) RETURNING id,email,display_name,status`,
    [body.email, body.displayName, passwordHash, body.departmentId ?? null, body.siteId ?? null])

  const user = result.rows[0]
  const verifyToken = randomToken()
  await pool.query(`INSERT INTO auth_tokens (user_id,purpose,token_hash,expires_at)
    VALUES ($1,'VERIFY_EMAIL',$2,now() + interval '24 hours')`, [user.id, sha256(verifyToken)])
  await pool.query(`INSERT INTO audit_events (actor_user_id,action,entity_type,entity_id,details,ip_address,user_agent)
    VALUES ($1,'auth.register','user',$1,$2,$3,$4)`, [user.id, JSON.stringify({ email: body.email }), req.ip, req.get('user-agent')])

  res.status(201).json({ success: true, accountStatus: 'PENDING', message: 'Registration received. Email verification and approval are required.' })
})

router.post('/login', loginLimiter, validateBody(loginSchema), async (req, res) => {
  const body = req.body as z.infer<typeof loginSchema>
  const email = body.email.trim().toLowerCase()
  const attempts = await pool.query(`SELECT count(*)::int AS count FROM login_attempts
    WHERE lower(email)=$1 AND succeeded=false AND attempted_at > now() - interval '15 minutes'`, [email])
  if (attempts.rows[0].count >= 5) {
    await pool.query(`INSERT INTO login_attempts(email,ip_address,succeeded) VALUES($1,$2,false)`, [email, req.ip])
    throw new AppError(429, 'Too many login attempts. Try again later.', 'RATE_LIMITED')
  }

  const result = await pool.query('SELECT id,password_hash,status,email_verified FROM hse_users WHERE lower(email)=lower($1)', [email])
  const user = result.rows[0]
  const valid = Boolean(user?.password_hash) && await verifyPassword(user.password_hash, body.password)
  await pool.query(`INSERT INTO login_attempts(email,ip_address,succeeded) VALUES($1,$2,$3)`, [email, req.ip, valid])

  if (!valid) throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS')
  if (!user.email_verified) throw new AppError(403, 'Email verification required', 'EMAIL_NOT_VERIFIED')
  if (user.status !== 'APPROVED') throw new AppError(403, 'Account is awaiting approval or has been restricted', 'ACCOUNT_NOT_APPROVED')

  const session = await createSession(user.id, req.ip, req.get('user-agent'))
  res.cookie(SESSION_COOKIE, session.sessionId, { ...cookieOptions(), maxAge: 12 * 60 * 60 * 1000 })
  res.cookie(CSRF_COOKIE, session.csrfToken, { ...cookieOptions(), httpOnly: false, maxAge: 12 * 60 * 60 * 1000 })
  res.json({ success: true })
})

router.get('/me', requireAuth, async (req, res) => {
  res.json({ success: true, user: req.auth })
})

router.post('/logout', requireAuth, requireCsrf, async (req, res) => {
  await revokeSession(req.cookies[SESSION_COOKIE])
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id,ip_address,user_agent)
    VALUES($1,'auth.logout','session',$2,$3,$4)`, [req.auth?.id, req.cookies[SESSION_COOKIE], req.ip, req.get('user-agent')])
  res.clearCookie(SESSION_COOKIE, cookieOptions())
  res.clearCookie(CSRF_COOKIE, cookieOptions())
  res.json({ success: true })
})

router.post('/verify-email', validateBody(z.object({ token: z.string().min(20).max(256) })), async (req, res) => {
  const tokenHash = sha256(req.body.token)
  const result = await pool.query(`UPDATE hse_users u SET email_verified=true,updated_at=now()
    FROM auth_tokens t WHERE t.user_id=u.id AND t.purpose='VERIFY_EMAIL'
    AND t.token_hash=$1 AND t.consumed_at IS NULL AND t.expires_at > now()
    RETURNING u.id,u.email`, [tokenHash])
  if (!result.rows[0]) throw new AppError(400, 'Verification token is invalid or expired', 'INVALID_TOKEN')
  await pool.query(`UPDATE auth_tokens SET consumed_at=now() WHERE token_hash=$1`, [tokenHash])
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id,details)
    VALUES($1,'auth.email_verified','user',$1,$2)`, [result.rows[0].id, JSON.stringify({ email: result.rows[0].email })])
  res.json({ success: true })
})

router.post('/forgot-password', validateBody(z.object({ email: z.string().email() })), async (req, res) => {
  const email = req.body.email.trim().toLowerCase()
  const result = await pool.query('SELECT id FROM hse_users WHERE lower(email)=lower($1)', [email])
  if (result.rows[0]) {
    const resetToken = randomToken()
    await pool.query(`INSERT INTO auth_tokens(user_id,purpose,token_hash,expires_at)
      VALUES($1,'RESET_PASSWORD',$2,now() + interval '1 hour')`, [result.rows[0].id, sha256(resetToken)])
    res.json({ success: true, message: 'If the account exists, password reset instructions are available.' })
    return
  }
  res.json({ success: true, message: 'If the account exists, password reset instructions are available.' })
})

router.post('/reset-password', validateBody(z.object({ token: z.string().min(20).max(256), password: z.string().min(12).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/) })), async (req, res) => {
  const tokenHash = sha256(req.body.token)
  const token = await pool.query(`SELECT user_id FROM auth_tokens WHERE purpose='RESET_PASSWORD'
    AND token_hash=$1 AND consumed_at IS NULL AND expires_at > now()`, [tokenHash])
  if (!token.rows[0]) throw new AppError(400, 'Reset token is invalid or expired', 'INVALID_TOKEN')

  const passwordHash = await hashPassword(req.body.password)
  await pool.query('UPDATE hse_users SET password_hash=$1,updated_at=now() WHERE id=$2', [passwordHash, token.rows[0].user_id])
  await pool.query(`UPDATE auth_tokens SET consumed_at=now() WHERE purpose='RESET_PASSWORD' AND token_hash=$1`, [tokenHash])
  await pool.query('UPDATE auth_sessions SET revoked_at=now() WHERE user_id=$1', [token.rows[0].user_id])
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id)
    VALUES($1,'auth.password_reset','user',$1)`, [token.rows[0].user_id])
  res.json({ success: true })
})

export default router
