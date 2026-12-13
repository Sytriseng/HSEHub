import type { PoolClient } from 'pg'
import { z } from 'zod'
import { databaseErrorCode } from './connection.js'
import { env } from '../config/env.js'
import { pool } from './pool.js'

const confirmationPhrase = 'SEED_HSEHUB_DEMO_DATA'
const departmentIdSchema = z.string().uuid()

const currentDate = new Date()
const reportYear = currentDate.getUTCFullYear()
const reportMonth = currentDate.getUTCMonth() + 1
const monthDate = (month: number, day = 15) =>
  new Date(Date.UTC(reportYear, month - 1, day)).toISOString().slice(0, 10)
const offsetDate = (days: number) => {
  const date = new Date(currentDate)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
const makeId = (prefix: string, index: number) =>
  `${prefix}${reportYear}${String(index).padStart(8, '0')}`

async function insertRows(
  client: PoolClient,
  table: string,
  columns: string[],
  rows: unknown[][],
): Promise<number> {
  if (!rows.length) return 0

  const values: unknown[] = []
  const tuples = rows.map((row) => {
    const placeholders = row.map((value) => {
      values.push(value)
      return `$${values.length}`
    })
    return `(${placeholders.join(',')})`
  })
  const result = await client.query(
    `INSERT INTO ${table} (${columns.join(',')}) VALUES ${tuples.join(',')} ON CONFLICT (id) DO NOTHING RETURNING id`,
    values,
  )
  return result.rowCount ?? 0
}

async function seedDemoData(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is disabled when NODE_ENV is production.')
  }
  if (process.env.HSEHUB_DEMO_SEED_CONFIRM !== confirmationPhrase) {
    throw new Error('Set HSEHUB_DEMO_SEED_CONFIRM to the documented confirmation phrase.')
  }

  const expectedDatabase = process.env.HSEHUB_DEMO_SEED_DATABASE?.trim()
  if (!expectedDatabase) {
    throw new Error('Set HSEHUB_DEMO_SEED_DATABASE to the exact intended database name.')
  }
  const departmentId = departmentIdSchema.parse(process.env.HSEHUB_DEMO_DEPARTMENT_ID)
  const client = await pool.connect()
  let transactionStarted = false

  try {
    const identity = await client.query<{
      database_name: string
      session_role: string
      current_role: string
    }>('SELECT current_database() AS database_name, session_user AS session_role, current_user AS current_role')
    const actualIdentity = identity.rows[0]
    if (!actualIdentity || actualIdentity.database_name !== expectedDatabase) {
      throw new Error('Connected database does not match HSEHUB_DEMO_SEED_DATABASE.')
    }
    if (actualIdentity.session_role !== 'hsehub_runtime' || actualIdentity.current_role !== 'hsehub_runtime') {
      throw new Error('Demo seeding requires a connection exclusively authenticated as hsehub_runtime.')
    }

    const department = await client.query(
      'SELECT id FROM hse_departments WHERE id=$1',
      [departmentId],
    )
    if (!department.rows[0]) throw new Error('HSEHUB_DEMO_DEPARTMENT_ID does not identify an existing department.')

    await client.query('BEGIN')
    transactionStarted = true
    let inserted = 0
    const demoNote = 'DEMO ONLY - synthetic reference record'

    inserted += await insertRows(client, 'hse_monthly_statistics', [
      'id', 'report_year', 'report_month', 'department_id', 'manpower',
      'working_days', 'overtime_hours', 'total_manhours', 'notes', 'is_demo',
    ], Array.from({ length: reportMonth }, (_, index) => {
      const month = index + 1
      const workingDays = month === reportMonth
        ? Math.max(1, Math.min(22, currentDate.getUTCDate()))
        : 22
      const manpower = 120
      return [
        makeId('80000000-0000-4000-8000-', month),
        reportYear, month, departmentId, manpower, workingDays,
        150, manpower * 8 * workingDays, demoNote, true,
      ]
    }))

    inserted += await insertRows(client, 'hse_plan_entries', [
      'id', 'plan_year', 'plan_month', 'department_id', 'program_name', 'category',
      'responsibility', 'frequency', 'planned_count', 'completed_count', 'remarks', 'is_demo',
    ], Array.from({ length: reportMonth * 4 }, (_, index) => {
      const month = Math.floor(index / 4) + 1
      const programIndex = index % 4
      const programs = [
        ['Monthly HSE coordination meeting', 'MANAGEMENT_LEADERSHIP'],
        ['Workplace HSE inspection', 'HSE_INSPECTION'],
        ['Employee HSE awareness session', 'TRAINING_AWARENESS'],
        ['HIRARC review', 'RISK_MANAGEMENT'],
      ] as const
      const [programName, category] = programs[programIndex]
      return [
        makeId('70000000-0000-4000-8000-', index + 1),
        reportYear, month, departmentId, programName, category,
        'HSE Department', 'Monthly', 1, month < reportMonth ? 1 : 0,
        demoNote, true,
      ]
    }))

    inserted += await insertRows(client, 'hse_incidents', [
      'id', 'incident_type', 'classification', 'statistic_category', 'lost_workdays',
      'incident_date', 'location', 'department_id', 'description', 'status', 'is_demo',
    ], [
      [makeId('90000000-0000-4000-8000-', 1), 'INJURY', 'Medical Treatment', 'MTC', 0, monthDate(Math.max(1, reportMonth - 2)), 'Demo workshop', departmentId, demoNote, 'CLOSED', true],
      [makeId('90000000-0000-4000-8000-', 2), 'INJURY', 'Lost Time', 'LTI', 2, monthDate(Math.max(1, reportMonth - 1), 8), 'Demo warehouse', departmentId, demoNote, 'IN_REVIEW', true],
      [makeId('90000000-0000-4000-8000-', 3), 'NEAR_MISS', 'Near miss', 'NEAR_MISS', 0, monthDate(reportMonth, 5), 'Demo loading area', departmentId, demoNote, 'OPEN', true],
    ])

    inserted += await insertRows(client, 'hse_corrective_actions', [
      'id', 'source_type', 'source_id', 'action_description', 'target_date',
      'priority', 'status', 'department_id', 'is_demo',
    ], [
      [makeId('b0000000-0000-4000-8000-', 1), 'DEMO', null, demoNote, offsetDate(7), 'HIGH', 'IN_PROGRESS', departmentId, true],
      [makeId('b0000000-0000-4000-8000-', 2), 'DEMO', null, demoNote, offsetDate(21), 'MEDIUM', 'OPEN', departmentId, true],
    ])

    inserted += await insertRows(client, 'hse_training', [
      'id', 'course_name', 'training_category', 'training_date', 'employee_name',
      'attendance', 'competency', 'department_id', 'is_demo',
    ], [
      [makeId('a0000000-0000-4000-8000-', 1), 'HSE induction', 'INDUCTION', monthDate(Math.max(1, reportMonth - 2)), 'Demo Employee 01', 'ATTENDED', 'Completed', departmentId, true],
      [makeId('a0000000-0000-4000-8000-', 2), 'Emergency response awareness', 'AWARENESS', monthDate(Math.max(1, reportMonth - 1)), 'Demo Employee 02', 'ATTENDED', 'Completed', departmentId, true],
      [makeId('a0000000-0000-4000-8000-', 3), 'Work at height competency', 'COMPETENCY', monthDate(reportMonth, 3), 'Demo Employee 03', 'REGISTERED', null, departmentId, true],
    ])

    inserted += await insertRows(client, 'hse_statutory_certificates', [
      'id', 'department_id', 'category', 'item_name', 'certificate_number',
      'authority', 'issue_date', 'expiry_date', 'record_status', 'remarks', 'is_demo',
    ], [
      ['50000000-0000-4000-8000-000000000001', departmentId, 'Lifting Equipment', 'Demo hoist certificate', 'DEMO-CERT-001', 'Demo Authority', offsetDate(-180), offsetDate(180), 'ACTIVE', demoNote, true],
      ['50000000-0000-4000-8000-000000000002', departmentId, 'Fire Safety', 'Demo fire system certificate', 'DEMO-CERT-002', 'Demo Authority', offsetDate(-300), offsetDate(20), 'ACTIVE', demoNote, true],
      ['50000000-0000-4000-8000-000000000003', departmentId, 'Electrical', 'Demo electrical certificate', 'DEMO-CERT-003', 'Demo Authority', offsetDate(-400), offsetDate(-10), 'ACTIVE', demoNote, true],
    ])

    inserted += await insertRows(client, 'hse_fire_extinguisher_assets', [
      'id', 'department_id', 'equipment_number', 'equipment_type', 'serial_number',
      'manufacture_date', 'expiry_date', 'location', 'tracking_status', 'ten_year_status', 'remarks', 'is_demo',
    ], [
      ['20000000-0000-4000-8000-000000000001', departmentId, 'DEMO-FE-001', 'ABC Dry Powder', 'DEMO-SN-001', offsetDate(-900), offsetDate(500), 'Demo Office', 'ACTIVE', 'WITHIN_10_YEARS', demoNote, true],
      ['20000000-0000-4000-8000-000000000002', departmentId, 'DEMO-FE-002', 'CO2', 'DEMO-SN-002', offsetDate(-1200), offsetDate(60), 'Demo Workshop', 'ACTIVE', 'WITHIN_10_YEARS', demoNote, true],
    ])

    inserted += await insertRows(client, 'hse_fire_extinguisher_inspections', [
      'id', 'asset_id', 'department_id', 'inspection_date', 'inspector_name', 'result', 'remarks', 'is_demo',
    ], [
      ['30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', departmentId, monthDate(Math.max(1, reportMonth - 1)), 'Demo Inspector', 'PASS', demoNote, true],
      ['30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', departmentId, monthDate(reportMonth), 'Demo Inspector', 'ACTION_REQUIRED', demoNote, true],
    ])

    inserted += await insertRows(client, 'hse_machinery_certificates', [
      'id', 'department_id', 'equipment_name', 'certificate_type', 'dosh_number',
      'expiry_date', 'record_status', 'remarks', 'is_demo',
    ], [
      ['40000000-0000-4000-8000-000000000001', departmentId, 'Demo passenger hoist', 'PMA', 'DEMO-DOSH-001', offsetDate(120), 'ACTIVE', demoNote, true],
      ['40000000-0000-4000-8000-000000000002', departmentId, 'Demo air receiver', 'PMT', 'DEMO-DOSH-002', offsetDate(25), 'ACTIVE', demoNote, true],
    ])

    inserted += await insertRows(client, 'hse_legal_obligations', [
      'id', 'department_id', 'legislation', 'obligation', 'description',
      'retention_period', 'start_date', 'expiry_date', 'person_in_charge',
      'compliance_status', 'remarks', 'is_demo',
    ], [
      ['60000000-0000-4000-8000-000000000001', departmentId, 'Demo safety legislation', 'Maintain training records', demoNote, '7 years', monthDate(1, 1), offsetDate(365), 'Demo HSE Officer', 'YES', demoNote, true],
      ['60000000-0000-4000-8000-000000000002', departmentId, 'Demo environmental legislation', 'Review waste controls', demoNote, '5 years', monthDate(1, 1), offsetDate(45), 'Demo HSE Officer', 'NO', demoNote, true],
      ['60000000-0000-4000-8000-000000000003', departmentId, 'Demo fire safety legislation', 'Maintain fire equipment', demoNote, 'N/A', monthDate(1, 1), offsetDate(180), 'Demo HSE Officer', 'N/A', demoNote, true],
    ])

    await client.query('COMMIT')
    transactionStarted = false
    console.log(JSON.stringify({ level: 'info', message: 'HSEHUB demo records seeded', inserted }))
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

seedDemoData()
  .finally(() => pool.end())
  .catch((error: unknown) => {
    console.error(JSON.stringify({
      level: 'error',
      message: 'HSEHUB demo seeding failed',
      code: databaseErrorCode(error),
    }))
    process.exitCode = 1
  })
