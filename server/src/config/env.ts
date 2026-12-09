import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgresql://hsehub:hsehub@localhost:5432/hsehub_dev'),
  SESSION_SECRET: z.string().min(32).default('development-only-change-this-secret-before-production'),
  DATA_ADAPTER: z.enum(['postgres', 'sharepoint']).default('postgres'),
  STORAGE_MODE: z.enum(['mock', 'onedrive', 'sharepoint']).default('mock'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  MICROSOFT_TENANT_ID: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_REDIRECT_URI: z.string().url().optional(),
  MICROSOFT_SCOPES: z.string().optional(),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV === 'production') {
    if (value.SESSION_SECRET.startsWith('development-only')) ctx.addIssue({ code: 'custom', path: ['SESSION_SECRET'], message: 'Must be changed in production' })
    if (value.DATABASE_URL.includes('hsehub:hsehub@localhost')) ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'Development database URL cannot be used in production' })
  }
})

const result = envSchema.safeParse(process.env)
if (!result.success) {
  console.error('Invalid environment configuration')
  console.error(result.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = {
  ...result.data,
  clientOrigins: result.data.CLIENT_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
}
