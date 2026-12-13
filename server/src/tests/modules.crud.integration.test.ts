import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createHash } from 'node:crypto'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('../database/pool.js', () => ({
  pool: { query, connect: vi.fn(), end: vi.fn() },
}))

import { createApp } from '../config/index.js'

const app = createApp()
const departmentId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const recordId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const csrfToken = 'test-csrf-token'
const sessionCookie = `hsehub_session=test-session; hsehub_csrf=${csrfToken}`

const modules = [
  ['incidents', { incident_type: 'NEAR_MISS', incident_date: '2026-12-09', location: 'Test location', description: 'Test only' }],
  ['inspections', { title: 'Test inspection', scheduled_date: '2026-12-09' }],
  ['hirarc', { activity: 'Test activity', hazard: 'Test hazard', likelihood: 2, severity: 3 }],
  ['chemicals', { chemical_name: 'Demo chemical' }],
  ['training', { course_name: 'Demo training' }],
  ['ptw', { permit_type: 'Hot work', work_location: 'Demo location' }],
  ['ppe', { item_name: 'Demo helmet' }],
  ['fire-safety', { equipment_name: 'Demo extinguisher' }],
  ['statistics', { report_year: 2026, report_month: 1, manpower: 10, working_days: 20, total_manhours: 1600 }],
  ['plan-entries', { plan_year: 2026, plan_month: 1, program_name: 'Demo inspection', category: 'HSE_INSPECTION', planned_count: 1, completed_count: 0 }],
  ['statutory-certificates', { category: 'Demo category', item_name: 'Demo certificate' }],
  ['fire-extinguishers', { equipment_number: 'DEMO-FE-TEST', equipment_type: 'ABC', location: 'Demo location' }],
  ['fire-extinguisher-inspections', { asset_id: recordId, inspection_date: '2026-12-09', result: 'PASS' }],
  ['machinery-certificates', { equipment_name: 'Demo hoist', certificate_type: 'PMA' }],
  ['legal-compliance', { legislation: 'Demo legislation', obligation: 'Demo obligation', compliance_status: 'YES' }],
] as const

function databaseResponse(sql: string) {
  if (sql.includes('FROM auth_sessions')) {
    return {
      rows: [{
        csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
        user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        email: 'department.user@example.test',
        display_name: 'Department User',
        status: 'APPROVED',
        role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        department_id: departmentId,
        site_id: null,
        role_name: 'HSE Manager',
        permissions: ['*'],
      }],
      rowCount: 1,
    }
  }
  if (sql.includes('SELECT count(*)')) return { rows: [{ total: 1 }], rowCount: 1 }
  if (sql.startsWith('SELECT * FROM hse_')) return { rows: [{ id: recordId, department_id: departmentId }], rowCount: 1 }
  if (sql.startsWith('INSERT INTO hse_')) return { rows: [{ id: recordId, department_id: departmentId }], rowCount: 1 }
  if (sql.startsWith('UPDATE hse_')) return { rows: [{ id: recordId, department_id: departmentId }], rowCount: 1 }
  if (sql.startsWith('DELETE FROM hse_')) return { rows: [{ id: recordId }], rowCount: 1 }
  return { rows: [], rowCount: 1 }
}

describe('HSE module CRUD route integration (database adapter mocked)', () => {
  beforeEach(() => {
    query.mockReset()
    query.mockImplementation((sql: string) => Promise.resolve(databaseResponse(sql)))
  })

  it.each(modules)('%s supports list, detail, create, update and delete routes', async (module, payload) => {
    const root = `/api/v1/modules/${module}`
    const list = await request(app).get(root).set('Cookie', sessionCookie)
    expect(list.status).toBe(200)
    expect(list.body.pagination.total).toBe(1)

    const detail = await request(app).get(`${root}/${recordId}`).set('Cookie', sessionCookie)
    expect(detail.status).toBe(200)

    const create = await request(app)
      .post(root)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send(payload)
    expect(create.status).toBe(201)

    const update = await request(app)
      .patch(`${root}/${recordId}`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send(payload)
    expect(update.status).toBe(200)

    const remove = await request(app)
      .delete(`${root}/${recordId}`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
    expect(remove.status).toBe(200)
  })

  it('keeps demo module reads and writes isolated from actual records', async () => {
    const list = await request(app)
      .get('/api/v1/modules/incidents?dataset=demo&year=2026&search=training')
      .set('Cookie', sessionCookie)
    expect(list.status).toBe(200)
    const select = query.mock.calls.find(([sql]) => String(sql).startsWith('SELECT * FROM hse_incidents WHERE'))
    expect(select?.[0]).toContain('WHERE is_demo=$1')
    expect(select?.[1]).toContain(true)

    const create = await request(app)
      .post('/api/v1/modules/incidents?dataset=demo')
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        incident_type: 'NEAR_MISS',
        incident_date: '2026-12-09',
        location: 'Demo test location',
        description: 'Synthetic demonstration record',
      })
    expect(create.status).toBe(201)
    const insert = query.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO hse_incidents'))
    expect(insert?.[0]).toContain('is_demo')
    expect(insert?.[1]).toContain(true)
  })

  it('forces create/update department ownership and scopes reads/writes', async () => {
    query.mockImplementation((sql: string) => {
      if (sql.includes('FROM auth_sessions')) {
        return Promise.resolve({
          rows: [{
            csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
            user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            email: 'department.user@example.test',
            display_name: 'Department User',
            status: 'APPROVED',
            role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            department_id: departmentId,
            site_id: null,
            role_name: 'HSE Manager',
            permissions: ['incidents.read', 'incidents.create', 'incidents.update', 'incidents.delete'],
          }],
          rowCount: 1,
        })
      }
      return Promise.resolve(databaseResponse(String(sql)))
    })
    const response = await request(app)
      .post('/api/v1/modules/incidents')
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({
        incident_type: 'NEAR_MISS',
        incident_date: '2026-12-09',
        location: 'Test location',
        description: 'Test only',
        department_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      })

    expect(response.status).toBe(201)
    const insert = query.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO hse_incidents'))
    expect(insert?.[1]).toContain(departmentId)

    await request(app).get(`/api/v1/modules/incidents/${recordId}`).set('Cookie', sessionCookie)
    const detail = query.mock.calls.find(([sql]) => String(sql).startsWith('SELECT * FROM hse_incidents WHERE'))
    expect(detail?.[0]).toContain('AND department_id=$3')
    expect(detail?.[1]).toContain(departmentId)

    await request(app)
      .patch(`/api/v1/modules/incidents/${recordId}`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ description: 'Updated test only' })
    const update = query.mock.calls.find(([sql]) => String(sql).startsWith('UPDATE hse_incidents'))
    expect(update?.[0]).toContain('AND department_id=$')
    expect(update?.[1]).toContain(departmentId)

    await request(app)
      .delete(`/api/v1/modules/incidents/${recordId}`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
    const remove = query.mock.calls.find(([sql]) => String(sql).startsWith('DELETE FROM hse_incidents'))
    expect(remove?.[0]).toContain('AND department_id=$3')
    expect(remove?.[1]).toContain(departmentId)
  })

  it('rejects users without a department assignment from scoped HSE modules', async () => {
    query.mockImplementation((sql: string) => {
      if (String(sql).includes('FROM auth_sessions')) {
        return Promise.resolve({
          rows: [{
            csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
            user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            email: 'unassigned@example.test',
            display_name: 'Unassigned User',
            status: 'APPROVED',
            role_id: null,
            department_id: null,
            site_id: null,
            role_name: 'HSE Executive',
            permissions: ['incidents.read'],
          }],
          rowCount: 1,
        })
      }
      return Promise.resolve(databaseResponse(String(sql)))
    })

    const response = await request(app).get('/api/v1/modules/incidents').set('Cookie', sessionCookie)
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('DEPARTMENT_ASSIGNMENT_REQUIRED')
  })

  it('rejects department managers changing users outside their department', async () => {
    const otherDepartmentId = '99999999-9999-4999-8999-999999999999'
    query.mockImplementation((sql: string) => {
      if (sql.includes('FROM auth_sessions')) {
        return Promise.resolve({
          rows: [{
            csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
            user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            email: 'manager@example.test',
            display_name: 'HSE Manager',
            status: 'APPROVED',
            role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            department_id: departmentId,
            site_id: null,
            role_name: 'HSE Manager',
            permissions: ['users.approve', 'users.manage'],
          }],
          rowCount: 1,
        })
      }
      if (sql.startsWith('SELECT id,email,status,department_id FROM hse_users')) {
        return Promise.resolve({ rows: [{ id: recordId, email: 'other@example.test', status: 'APPROVED', department_id: otherDepartmentId }], rowCount: 1 })
      }
      return Promise.resolve(databaseResponse(String(sql)))
    })

    const statusResponse = await request(app)
      .patch(`/api/v1/users/${recordId}/status`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'SUSPENDED' })

    expect(statusResponse.status).toBe(403)
    expect(statusResponse.body.code).toBe('DEPARTMENT_RESTRICTED')
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('UPDATE hse_users SET status='))).toBe(false)
  })

  it('rejects department managers assigning users or departments outside their scope', async () => {
    const otherDepartmentId = '99999999-9999-4999-8999-999999999999'
    query.mockImplementation((sql: string) => {
      if (sql.includes('FROM auth_sessions')) {
        return Promise.resolve({
          rows: [{
            csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
            user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            email: 'manager@example.test',
            display_name: 'HSE Manager',
            status: 'APPROVED',
            role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            department_id: departmentId,
            site_id: null,
            role_name: 'HSE Manager',
            permissions: ['users.manage'],
          }],
          rowCount: 1,
        })
      }
      if (sql.startsWith('SELECT id,department_id FROM hse_users')) {
        return Promise.resolve({ rows: [{ id: recordId, department_id: departmentId }], rowCount: 1 })
      }
      if (sql.startsWith('SELECT id,name FROM hse_roles')) {
        return Promise.resolve({ rows: [{ id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', name: 'HSE Executive' }], rowCount: 1 })
      }
      return Promise.resolve(databaseResponse(String(sql)))
    })

    const response = await request(app)
      .patch(`/api/v1/users/${recordId}/assignment`)
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ roleId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', departmentId: otherDepartmentId })

    expect(response.status).toBe(403)
    expect(response.body.code).toBe('DEPARTMENT_RESTRICTED')
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('UPDATE hse_users SET role_id='))).toBe(false)
  })

  it('rejects a manager assigning the System Administrator role', async () => {
    query.mockImplementation((sql: string) => {
      if (sql.includes('FROM auth_sessions')) {
        return Promise.resolve({
          rows: [{
            csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
            user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            email: 'manager@example.test',
            display_name: 'HSE Manager',
            status: 'APPROVED',
            role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            department_id: departmentId,
            site_id: null,
            role_name: 'HSE Manager',
            permissions: ['users.manage'],
          }],
          rowCount: 1,
        })
      }
      if (sql.startsWith('SELECT id,department_id FROM hse_users')) {
        return Promise.resolve({ rows: [{ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', department_id: departmentId }], rowCount: 1 })
      }
      if (sql.startsWith('SELECT id,name FROM hse_roles')) {
        return Promise.resolve({ rows: [{ id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', name: 'System Administrator' }], rowCount: 1 })
      }
      return Promise.resolve(databaseResponse(String(sql)))
    })

    const response = await request(app)
      .patch('/api/v1/users/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/assignment')
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ roleId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' })

    expect(response.status).toBe(403)
    expect(response.body.code).toBe('PRIVILEGED_ROLE_ASSIGNMENT')
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('UPDATE hse_users'))).toBe(false)
  })

  it('rejects state-changing requests with an invalid CSRF token', async () => {
    const response = await request(app)
      .post('/api/v1/modules/incidents')
      .set('Cookie', sessionCookie)
      .set('X-CSRF-Token', 'invalid-token')
      .send({ incident_type: 'NEAR_MISS', incident_date: '2026-12-09', location: 'Test', description: 'Test' })

    expect(response.status).toBe(403)
    expect(response.body.code).toBe('CSRF_VALIDATION_FAILED')
    expect(query.mock.calls.some(([sql]) => String(sql).startsWith('INSERT INTO hse_incidents'))).toBe(false)
  })
})
