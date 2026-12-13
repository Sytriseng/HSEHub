import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createHash } from 'node:crypto'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('../database/pool.js', () => ({
  pool: { query, connect: vi.fn(), end: vi.fn() },
}))

import { createApp } from '../config/index.js'

const app = createApp()
const csrfToken = 'dashboard-test-csrf'
const sessionCookie = `hsehub_session=dashboard-test-session; hsehub_csrf=${csrfToken}`
const departmentId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function databaseResponse(sql: string) {
  if (sql.includes('FROM auth_sessions')) {
    return {
      rows: [{
        csrf_token_hash: createHash('sha256').update(csrfToken).digest('hex'),
        user_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        email: 'dashboard.user@example.test',
        display_name: 'Dashboard User',
        status: 'APPROVED',
        role_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        department_id: departmentId,
        site_id: null,
        role_name: 'HSE Manager',
        permissions: ['dashboard.read'],
      }],
      rowCount: 1,
    }
  }
  if (sql.includes('AS total_incidents')) {
    return {
      rows: [{
        total_incidents: 3, near_misses: 1, lti: 2, mtc: 1, fatalities: 0,
        first_aid_cases: 0, occupational_illnesses: 0, fire_explosions: 0,
        spills: 0, property_damage: 0, environmental_cases: 0, lost_workdays: 4,
      }],
      rowCount: 1,
    }
  }
  if (sql.includes('GROUP BY extract(month FROM incident_date)')) {
    return { rows: [{ month: 1, lti: 1, mtc: 0, fatalities: 0, near_misses: 0 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_monthly_statistics')) {
    return { rows: [{ total_manhours: '100000', working_days: '44', average_manpower: '120' }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_plan_entries')) {
    return {
      rows: [
        { month: 1, planned: '10', completed: '8', training_planned: '2', training_completed: '1' },
        { month: 2, planned: '10', completed: '8', training_planned: '2', training_completed: '1' },
        { month: 3, planned: '10', completed: '0', training_planned: '2', training_completed: '0' },
      ],
      rowCount: 3,
    }
  }
  if (sql.includes('FROM hse_inspections') && sql.includes('SELECT title AS inspection_type')) {
    return { rows: [{ inspection_type: 'Monthly inspection', completed: 4, planned: 5 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_inspections')) {
    return { rows: [{ completed: 4, planned: 5 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_training')) {
    return { rows: [{ category: 'INDUCTION', done: 1 }], rowCount: 1 }
  }
  if (sql.includes('WITH certificate_expiries')) {
    return { rows: [{ expired: 1, urgent: 1, upcoming: 1, valid: 7 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_legal_obligations')) {
    return { rows: [{ compliant: 2, non_compliant: 1, not_applicable: 3 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_fire_extinguisher_assets')) {
    return { rows: [{ equipment_type: 'ABC', total: 2, expired: 0, urgent: 1, upcoming: 0 }], rowCount: 1 }
  }
  if (sql.includes('FROM hse_corrective_actions')) {
    return { rows: [{ open_actions: 2, overdue_actions: 1 }], rowCount: 1 }
  }
  return { rows: [], rowCount: 0 }
}

describe('HSE dashboard KPI integration (database adapter mocked)', () => {
  beforeEach(() => {
    query.mockReset()
    query.mockImplementation((sql: string) => Promise.resolve(databaseResponse(sql)))
  })

  it('calculates the selected department demo KPIs and isolates the dataset', async () => {
    const response = await request(app)
      .get('/api/v1/dashboard/kpis?year=2026&month=2&dataset=demo')
      .set('Cookie', sessionCookie)

    expect(response.status).toBe(200)
    expect(response.body.data.demo).toBe(true)
    expect(response.body.data.source).toBe('DEMONSTRATION_DATA')
    expect(response.body.data.summary.trif).toBe(30)
    expect(response.body.data.summary.trainingCompliance).toBe(50)
    expect(response.body.data.summary.legalCompliance).toBe(66.67)
    expect(response.body.data.summary.inspectionCompliance).toBe(80)
    expect(response.body.data.summary.planImplementation).toBeCloseTo(53.33)
    expect(response.body.data.summary.majorIncidents).toBeNull()
    expect(response.body.data.summary.majorIncidentStatus).toBe('PENDING_DEFINITION')

    const metricCalls = query.mock.calls.filter(([sql]) => String(sql).includes('FROM hse_'))
    expect(metricCalls).toHaveLength(11)
    for (const [, values] of metricCalls) {
      expect(values?.[0]).toBe(true)
      expect(values?.[3]).toBe(departmentId)
    }

    const trainingQuery = metricCalls.find(([sql]) => String(sql).includes('FROM hse_training'))
    expect(trainingQuery?.[0]).toContain('training_date IS NOT NULL')
    const certificatesQuery = metricCalls.find(([sql]) => String(sql).includes('WITH certificate_expiries'))
    expect(certificatesQuery?.[0]).toContain('issue_date <= $5::date')
    const legalQuery = metricCalls.find(([sql]) => String(sql).includes('FROM hse_legal_obligations'))
    expect(legalQuery?.[0]).toContain('start_date <= $5::date')
    expect(legalQuery?.[1]?.[4]).toBe('2026-02-28')
  })

  it('rejects a request for a different department before querying dashboard tables', async () => {
    const response = await request(app)
      .get('/api/v1/dashboard/kpis?year=2026&month=2&departmentId=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
      .set('Cookie', sessionCookie)

    expect(response.status).toBe(403)
    expect(response.body.code).toBe('DEPARTMENT_RESTRICTED')
    expect(query.mock.calls.some(([sql]) => String(sql).includes('FROM hse_'))).toBe(false)
  })
})
