import type { Request, Response, NextFunction } from 'express'
import { AppError } from './error.js'

export function requireDepartmentScope(req: Request, _res: Response, next: NextFunction): void {
  const requestedDepartment = req.body?.departmentId ?? req.query.departmentId
  const principal = req.auth
  if (!principal) throw new AppError(401, 'Authentication required', 'UNAUTHENTICATED')

  if (principal.permissions.includes('*') || principal.permissions.includes('users.manage')) {
    next()
    return
  }

  if (requestedDepartment && principal.departmentId && requestedDepartment !== principal.departmentId) {
    throw new AppError(403, 'Department access denied', 'DEPARTMENT_RESTRICTED')
  }
  if (!principal.departmentId && !principal.permissions.includes('dashboard.read')) {
    throw new AppError(403, 'Department assignment required', 'DEPARTMENT_RESTRICTED')
  }
  next()
}
