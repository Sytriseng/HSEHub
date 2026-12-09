import type { NextFunction, Request, Response } from 'express'
import { findSession, csrfMatches } from '../auth/service.js'

export const SESSION_COOKIE = 'hsehub_session'
export const CSRF_COOKIE = 'hsehub_csrf'

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const sessionId = req.cookies?.[SESSION_COOKIE]
  if (!sessionId) {
    res.status(401).json({ success: false, code: 'UNAUTHENTICATED', message: 'Authentication required' })
    return
  }

  const session = await findSession(sessionId)
  if (!session) {
    res.clearCookie(SESSION_COOKIE)
    res.clearCookie(CSRF_COOKIE)
    res.status(401).json({ success: false, code: 'SESSION_EXPIRED', message: 'Session is missing or expired' })
    return
  }
  if (session.principal.status !== 'APPROVED') {
    res.status(403).json({ success: false, code: 'ACCOUNT_NOT_APPROVED', message: 'Account is not approved for access' })
    return
  }

  req.auth = session.principal
  res.locals.authSession = session
  next()
}

export function requireCsrf(req: Request, res: Response, next: NextFunction): void {
  const session = res.locals.authSession as { csrfTokenHash: string } | undefined
  const supplied = req.get('x-csrf-token') ?? req.cookies?.[CSRF_COOKIE]
  if (!session || !csrfMatches(session, supplied)) {
    res.status(403).json({ success: false, code: 'CSRF_VALIDATION_FAILED', message: 'CSRF validation failed' })
    return
  }
  next()
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const permissions = req.auth?.permissions ?? []
    if (!permissions.includes('*') && !permissions.includes(permission)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Insufficient permission' })
      return
    }
    next()
  }
}
