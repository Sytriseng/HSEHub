import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../config/index.js'
import { hashPassword, verifyPassword, randomToken, sha256 } from '../auth/crypto.js'
import { requirePermission } from '../middleware/auth.js'

const app = createApp()

describe('authentication foundation', () => {
  it('hashes passwords with Argon2id and verifies correctly', async () => {
    const hash = await hashPassword('StrongPassword123')
    expect(hash).toMatch(/\$argon2id\$/)
    expect(await verifyPassword(hash, 'StrongPassword123')).toBe(true)
    expect(await verifyPassword(hash, 'WrongPassword123')).toBe(false)
  })

  it('creates opaque tokens and stable SHA-256 hashes', () => {
    const token = randomToken()
    expect(token.length).toBeGreaterThanOrEqual(40)
    expect(sha256(token)).toHaveLength(64)
  })

  it('rejects unauthenticated protected requests', async () => {
    const response = await request(app).get('/api/v1/auth/me')
    expect(response.status).toBe(401)
    expect(response.body.code).toBe('UNAUTHENTICATED')
  })

  it('rejects unauthenticated user administration', async () => {
    const response = await request(app).get('/api/v1/users')
    expect(response.status).toBe(401)
  })

  it('returns versioned health status', async () => {
    const response = await request(app).get('/api/v1/health')
    expect([200,503]).toContain(response.status)
    expect(response.body).toHaveProperty('checks.database')
  })

  it('reports Microsoft integration without exposing secrets', async () => {
    const response = await request(app).get('/api/v1/microsoft/status')
    expect(response.status).toBe(200)
    expect(response.body).not.toHaveProperty('clientSecret')
    expect(response.body.configured).toBe(false)
  })

  it('rejects unauthorized mock storage access', async () => {
    const response = await request(app).get('/api/v1/storage/files')
    expect(response.status).toBe(401)
  })

  it('rejects unauthorized HSE module access', async () => {
    const response = await request(app).get('/api/v1/modules/incidents')
    expect(response.status).toBe(401)
  })

  it('enforces permission middleware server-side', () => {
    const middleware = requirePermission('users.approve')
    const req = { auth: { permissions: ['dashboard.read'] } } as any
    let status = 200
    const res = { status(code: number) { status = code; return this }, json() { return this } } as any
    let nextCalled = false
    middleware(req, res, () => { nextCalled = true })
    expect(status).toBe(403)
    expect(nextCalled).toBe(false)
  })
})
