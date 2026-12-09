import { Router } from 'express'

const router = Router()

router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    application: 'HSEHUB API',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV ?? 'development',
  })
})

export default router
