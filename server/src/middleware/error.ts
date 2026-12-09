import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { databaseErrorCode } from '../database/connection.js'
import { log } from '../services/logger.js'

export class AppError extends Error {
  constructor(public statusCode: number, message: string, public code = 'APP_ERROR', public details?: unknown) {
    super(message)
  }
}

export function notFound(req: Request, res: Response): void {
  res.status(404).json({ success: false, code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} was not found` })
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Request validation failed', details: error.flatten() })
    return
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ success: false, code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) })
    return
  }

  log('error', 'Unhandled request error', {
    method: req.method,
    path: req.path,
    errorName: error instanceof Error ? error.name : 'UnknownError',
    errorCode: databaseErrorCode(error),
  })
  res.status(500).json({ success: false, code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' })
}
