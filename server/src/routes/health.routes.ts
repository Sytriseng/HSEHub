import { Router } from 'express'
import { checkDatabase } from '../database/pool.js'

const router = Router()

router.get('/', async (_req, res) => {
  const database = await checkDatabase()
  res.status(database ? 200 : 503).json({
    success: database,
    application: 'HSEHUB API',
    status: database ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV ?? 'development',
    checks: { database },
  })
})

export default router
