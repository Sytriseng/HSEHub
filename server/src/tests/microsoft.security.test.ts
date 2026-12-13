import { beforeEach, describe, expect, it, vi } from 'vitest'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('../database/pool.js', () => ({
  pool: { query, connect: vi.fn(), end: vi.fn() },
}))

import { resolveMicrosoftUser } from '../routes/microsoft.routes.js'

describe('Microsoft identity resolution', () => {
  beforeEach(() => {
    query.mockReset()
  })

  it('does not link an existing account by email alone', async () => {
    query.mockImplementation((sql: string) => {
      if (sql.includes('microsoft_oid=$1')) return Promise.resolve({ rows: [], rowCount: 0 })
      if (sql.includes('lower(email)=lower')) return Promise.resolve({ rows: [{ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }], rowCount: 1 })
      return Promise.resolve({ rows: [], rowCount: 0 })
    })

    await expect(resolveMicrosoftUser(
      { id: 'microsoft-oid-new', displayName: 'Test User', mail: 'existing@example.test' },
      {},
      'existing@example.test',
    )).rejects.toMatchObject({ statusCode: 409, code: 'MICROSOFT_LINK_REQUIRED' })

    expect(query.mock.calls.some(([sql]) => String(sql).includes('microsoft_oid=$1'))).toBe(true)
  })

  it('allows an authenticated explicit account link only when the identity is unused', async () => {
    query.mockImplementation((sql: string) => {
      if (sql.startsWith('SELECT id FROM hse_users WHERE id=$1')) {
        return Promise.resolve({ rows: [{ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }], rowCount: 1 })
      }
      if (sql.includes('microsoft_oid=$1 AND id<>$2')) {
        return Promise.resolve({ rows: [], rowCount: 0 })
      }
      return Promise.resolve({ rows: [], rowCount: 0 })
    })

    await expect(resolveMicrosoftUser(
      { id: 'microsoft-oid-explicit', displayName: 'Test User' },
      { user_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
      'test@example.test',
    )).resolves.toBe('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  })

  it('rejects an explicit link when the Microsoft identity belongs to another account', async () => {
    query.mockImplementation((sql: string) => {
      if (sql.startsWith('SELECT id FROM hse_users WHERE id=$1')) {
        return Promise.resolve({ rows: [{ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }], rowCount: 1 })
      }
      if (sql.includes('microsoft_oid=$1 AND id<>$2')) {
        return Promise.resolve({ rows: [{ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }], rowCount: 1 })
      }
      return Promise.resolve({ rows: [], rowCount: 0 })
    })

    await expect(resolveMicrosoftUser(
      { id: 'microsoft-oid-used', displayName: 'Test User' },
      { user_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
      'test@example.test',
    ).catch((error: unknown) => error)).resolves.toMatchObject({
      statusCode: 409,
      code: 'MICROSOFT_IDENTITY_CONFLICT',
    })
  })
})
