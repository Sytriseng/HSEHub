import { env } from '../config/env.js'

const sensitiveKeys = /pass(word)?|secret|token|authorization|cookie|refresh|(?:database|supabase|migration|connection).?(?:url|uri|string)|credential/i

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sensitiveKeys.test(key) ? '[REDACTED]' : redact(item)]))
  }
  return value
}

export function log(level: 'debug' | 'info' | 'warn' | 'error', message: string, details?: unknown): void {
  const ranks = { debug: 10, info: 20, warn: 30, error: 40 }
  if (ranks[level] < ranks[env.LOG_LEVEL]) return
  const output = { level, message, timestamp: new Date().toISOString(), ...(details ? { details: redact(details) } : {}) }
  console[level === 'debug' ? 'log' : level](JSON.stringify(output))
}
