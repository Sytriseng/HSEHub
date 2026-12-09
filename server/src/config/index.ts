import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { env } from './env.js'
import healthRoutes from '../routes/health.routes.js'
import authRoutes from '../routes/auth.routes.js'
import usersRoutes from '../routes/users.routes.js'
import modulesRoutes from '../routes/modules.routes.js'
import storageRoutes from '../routes/storage.routes.js'
import dashboardRoutes from '../routes/dashboard.routes.js'
import notificationsRoutes from '../routes/notifications.routes.js'
import microsoftRoutes from '../routes/microsoft.routes.js'
import { errorHandler, notFound } from '../middleware/error.js'
import { log } from '../services/logger.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-origin' } }))
  app.use(cors({
    origin(origin, callback) {
      if (!origin || env.clientOrigins.includes(origin)) callback(null, true)
      else callback(null, false)
    },
    credentials: true,
  }))
  app.use(cookieParser())
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))

  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint()
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000
      log('info', 'API request', { method: req.method, path: req.path, status: res.statusCode, durationMs: Math.round(durationMs) })
    })
    next()
  })

  app.get('/api', (_req, res) => {
    res.json({ name: 'HSEHUB API', version: '1.0.0', adapters: { data: env.DATA_ADAPTER, storage: env.STORAGE_MODE } })
  })
  app.use('/api/v1/health', healthRoutes)
  app.use('/api/v1/auth', authRoutes)
  app.use('/api/v1/users', usersRoutes)
  app.use('/api/v1/modules', modulesRoutes)
  app.use('/api/v1/storage', storageRoutes)
  app.use('/api/v1/dashboard', dashboardRoutes)
  app.use('/api/v1/notifications', notificationsRoutes)
  app.use('/api/v1/microsoft', microsoftRoutes)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
