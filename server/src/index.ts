import { createApp } from './config/index.js'
import { env } from './config/env.js'
import { pool } from './database/pool.js'
import { log } from './services/logger.js'

const app = createApp()
const server = app.listen(env.PORT, () => {
  log('info', 'HSEHUB API started', { port: env.PORT, environment: env.NODE_ENV })
})

async function shutdown(signal: string): Promise<void> {
  log('info', 'Graceful shutdown started', { signal })
  server.close(async () => {
    await pool.end()
    process.exit(0)
  })
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))
