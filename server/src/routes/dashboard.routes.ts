import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { requireAuth, requirePermission } from '../middleware/auth.js'
import { AppError } from '../middleware/error.js'

const router = Router()
router.use(requireAuth, requirePermission('dashboard.read'))

const dashboardQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2200),
  month: z.coerce.number().int().min(1).max(12),
  dataset: z.enum(['actual', 'demo']).default('actual'),
  departmentId: z.string().uuid().optional(),
})

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function percentage(numerator: number, denominator: number): number | null {
  return denominator > 0 ? Math.round((numerator / denominator) * 10_000) / 100 : null
}

function numeric(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

router.get('/kpis', async (req, res) => {
  const parsed = dashboardQuery.safeParse(req.query)
  if (!parsed.success) throw new AppError(400, 'Dashboard filters are invalid', 'VALIDATION_ERROR')

  const auth = req.auth
  if (!auth) throw new AppError(401, 'Authentication required', 'UNAUTHENTICATED')
  const isGlobal = auth.permissions.includes('*')
  if (!isGlobal && !auth.departmentId) {
    throw new AppError(403, 'A department assignment is required to view dashboard metrics', 'DEPARTMENT_ASSIGNMENT_REQUIRED')
  }
  if (!isGlobal && parsed.data.departmentId && parsed.data.departmentId !== auth.departmentId) {
    throw new AppError(403, 'Dashboard data is restricted to your department', 'DEPARTMENT_RESTRICTED')
  }

  const { year, month, dataset } = parsed.data
  const departmentId = isGlobal ? parsed.data.departmentId ?? null : auth.departmentId
  const isDemo = dataset === 'demo'
  const periodEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  const filterValues = [isDemo, year, month, departmentId]
  const departmentFilter = '($4::uuid IS NULL OR department_id=$4)'

  const [
    incidentsResult,
    incidentMonthsResult,
    statisticsResult,
    planMonthsResult,
    inspectionResult,
    trainingCategoriesResult,
    certificatesResult,
    legalResult,
    extinguisherResult,
    inspectionTypesResult,
    actionsResult,
  ] = await Promise.all([
    pool.query(`
      SELECT
        count(*)::int AS total_incidents,
        count(*) FILTER (WHERE incident_type='NEAR_MISS' OR statistic_category='NEAR_MISS')::int AS near_misses,
        count(*) FILTER (WHERE statistic_category='LTI')::int AS lti,
        count(*) FILTER (WHERE statistic_category='MTC')::int AS mtc,
        count(*) FILTER (WHERE statistic_category='FATALITY')::int AS fatalities,
        count(*) FILTER (WHERE statistic_category='FAC')::int AS first_aid_cases,
        count(*) FILTER (WHERE statistic_category='OCCUPATIONAL_ILLNESS')::int AS occupational_illnesses,
        count(*) FILTER (WHERE statistic_category='FIRE_EXPLOSION')::int AS fire_explosions,
        count(*) FILTER (WHERE statistic_category='SPILL')::int AS spills,
        count(*) FILTER (WHERE statistic_category='PROPERTY_DAMAGE')::int AS property_damage,
        count(*) FILTER (WHERE statistic_category='ENVIRONMENTAL_CASE')::int AS environmental_cases,
        coalesce(sum(lost_workdays), 0)::numeric AS lost_workdays
      FROM hse_incidents
      WHERE is_demo=$1 AND extract(year FROM incident_date)=$2
        AND incident_date < make_date($2::int, $3::int, 1) + interval '1 month'
        AND ${departmentFilter}
    `, filterValues),
    pool.query(`
      SELECT extract(month FROM incident_date)::int AS month,
        count(*) FILTER (WHERE statistic_category='LTI')::int AS lti,
        count(*) FILTER (WHERE statistic_category='MTC')::int AS mtc,
        count(*) FILTER (WHERE statistic_category='FATALITY')::int AS fatalities,
        count(*) FILTER (WHERE statistic_category='FAC')::int AS first_aid_cases,
        count(*) FILTER (WHERE statistic_category='NEAR_MISS' OR incident_type='NEAR_MISS')::int AS near_misses,
        count(*) FILTER (WHERE statistic_category='OCCUPATIONAL_ILLNESS')::int AS occupational_illnesses,
        count(*) FILTER (WHERE statistic_category='FIRE_EXPLOSION')::int AS fire_explosions,
        count(*) FILTER (WHERE statistic_category='SPILL')::int AS spills,
        count(*) FILTER (WHERE statistic_category='PROPERTY_DAMAGE')::int AS property_damage,
        count(*) FILTER (WHERE statistic_category='ENVIRONMENTAL_CASE')::int AS environmental_cases
      FROM hse_incidents
      WHERE is_demo=$1 AND extract(year FROM incident_date)=$2
        AND extract(month FROM incident_date) <= $3
        AND ${departmentFilter}
      GROUP BY extract(month FROM incident_date)
    `, filterValues),
    pool.query(`
      SELECT coalesce(sum(total_manhours), 0)::numeric AS total_manhours,
        coalesce(sum(working_days), 0)::numeric AS working_days,
        avg(manpower)::numeric AS average_manpower
      FROM hse_monthly_statistics
      WHERE is_demo=$1 AND report_year=$2 AND report_month <= $3
        AND ${departmentFilter}
    `, filterValues),
    pool.query(`
      SELECT plan_month AS month,
        coalesce(sum(planned_count), 0)::numeric AS planned,
        coalesce(sum(completed_count), 0)::numeric AS completed,
        coalesce(sum(planned_count) FILTER (WHERE category='TRAINING_AWARENESS'), 0)::numeric AS training_planned,
        coalesce(sum(completed_count) FILTER (WHERE category='TRAINING_AWARENESS'), 0)::numeric AS training_completed
      FROM hse_plan_entries
      WHERE is_demo=$1 AND plan_year=$2 AND ${departmentFilter}
      GROUP BY plan_month
      ORDER BY plan_month
    `, filterValues),
    pool.query(`
      SELECT count(*) FILTER (WHERE status='COMPLETED')::int AS completed,
        count(*) FILTER (WHERE status <> 'CANCELLED')::int AS planned
      FROM hse_inspections
      WHERE is_demo=$1 AND extract(year FROM scheduled_date)=$2
        AND extract(month FROM scheduled_date) <= $3
        AND ${departmentFilter}
    `, filterValues),
    pool.query(`
      SELECT coalesce(training_category, 'UNCATEGORIZED') AS category,
        count(*) FILTER (WHERE attendance='ATTENDED')::int AS done
      FROM hse_training
      WHERE is_demo=$1 AND training_date IS NOT NULL
        AND extract(year FROM training_date)=$2
        AND extract(month FROM training_date) <= $3
        AND ${departmentFilter}
      GROUP BY coalesce(training_category, 'UNCATEGORIZED')
      ORDER BY category
    `, filterValues),
    pool.query(`
      WITH certificate_expiries AS (
        SELECT expiry_date
        FROM hse_statutory_certificates
        WHERE is_demo=$1 AND record_status='ACTIVE' AND expiry_date IS NOT NULL
          AND (issue_date IS NULL OR issue_date <= $5::date)
          AND ${departmentFilter}
        UNION ALL
        SELECT expiry_date
        FROM hse_machinery_certificates
        WHERE is_demo=$1 AND record_status='ACTIVE' AND expiry_date IS NOT NULL
          AND ${departmentFilter}
      )
      SELECT
        count(*) FILTER (WHERE expiry_date < $5::date)::int AS expired,
        count(*) FILTER (WHERE expiry_date >= $5::date AND expiry_date <= $5::date + 30)::int AS urgent,
        count(*) FILTER (WHERE expiry_date > $5::date + 30 AND expiry_date <= $5::date + 90)::int AS upcoming,
        count(*) FILTER (WHERE expiry_date > $5::date + 90)::int AS valid
      FROM certificate_expiries
    `, [isDemo, year, month, departmentId, periodEnd]),
    pool.query(`
      SELECT
        count(*) FILTER (WHERE compliance_status='YES')::int AS compliant,
        count(*) FILTER (WHERE compliance_status='NO')::int AS non_compliant,
        count(*) FILTER (WHERE compliance_status='N/A')::int AS not_applicable
      FROM hse_legal_obligations
      WHERE is_demo=$1
        AND (start_date IS NULL OR start_date <= $5::date)
        AND (expiry_date IS NULL OR expiry_date >= $5::date)
        AND ${departmentFilter}
    `, [...filterValues, periodEnd]),
    pool.query(`
      SELECT equipment_type,
        count(*)::int AS total,
        count(*) FILTER (WHERE expiry_date < $5::date)::int AS expired,
        count(*) FILTER (WHERE expiry_date >= $5::date AND expiry_date <= $5::date + 30)::int AS urgent,
        count(*) FILTER (WHERE expiry_date > $5::date + 30 AND expiry_date <= $5::date + 90)::int AS upcoming
      FROM hse_fire_extinguisher_assets
      WHERE is_demo=$1 AND ${departmentFilter}
      GROUP BY equipment_type
      ORDER BY equipment_type
    `, [isDemo, year, month, departmentId, periodEnd]),
    pool.query(`
      SELECT title AS inspection_type,
        count(*) FILTER (WHERE status='COMPLETED')::int AS completed,
        count(*) FILTER (WHERE status <> 'CANCELLED')::int AS planned
      FROM hse_inspections
      WHERE is_demo=$1 AND extract(year FROM scheduled_date)=$2
        AND extract(month FROM scheduled_date) <= $3
        AND ${departmentFilter}
      GROUP BY title
      ORDER BY title
    `, filterValues),
    pool.query(`
      SELECT count(*) FILTER (WHERE status <> 'CLOSED')::int AS open_actions,
        count(*) FILTER (WHERE status <> 'CLOSED' AND target_date < $5::date)::int AS overdue_actions
      FROM hse_corrective_actions
      WHERE is_demo=$1 AND created_at < $5::date + interval '1 day'
        AND ${departmentFilter}
    `, [isDemo, year, month, departmentId, periodEnd]),
  ])

  const incident = incidentsResult.rows[0]
  const incidentCounts = {
    lti: numeric(incident.lti),
    mtc: numeric(incident.mtc),
    fatalities: numeric(incident.fatalities),
    firstAidCases: numeric(incident.first_aid_cases),
    nearMisses: numeric(incident.near_misses),
    occupationalIllnesses: numeric(incident.occupational_illnesses),
    fireExplosions: numeric(incident.fire_explosions),
    spills: numeric(incident.spills),
    propertyDamage: numeric(incident.property_damage),
    environmentalCases: numeric(incident.environmental_cases),
  }

  const statistics = statisticsResult.rows[0]
  const totalManhours = numeric(statistics.total_manhours)
  const lti = numeric(incident.lti)
  const mtc = numeric(incident.mtc)
  const trif = totalManhours > 0 ? ((lti + mtc) / totalManhours) * 1_000_000 : null
  const annualPlan = planMonthsResult.rows.reduce((sum, row) => sum + numeric(row.planned), 0)
  const yearToDatePlan = planMonthsResult.rows
    .filter((row) => numeric(row.month) <= month)
    .reduce((sum, row) => sum + numeric(row.planned), 0)
  const yearToDateCompleted = planMonthsResult.rows
    .filter((row) => numeric(row.month) <= month)
    .reduce((sum, row) => sum + numeric(row.completed), 0)
  const trainingPlanned = planMonthsResult.rows
    .filter((row) => numeric(row.month) <= month)
    .reduce((sum, row) => sum + numeric(row.training_planned), 0)
  const trainingCompleted = planMonthsResult.rows
    .filter((row) => numeric(row.month) <= month)
    .reduce((sum, row) => sum + numeric(row.training_completed), 0)
  const certificateCounts = certificatesResult.rows[0]
  const legalCounts = legalResult.rows[0]
  const applicableLegal = numeric(legalCounts.compliant) + numeric(legalCounts.non_compliant)
  const inspectionCounts = inspectionResult.rows[0]
  const monthlyPlan = Array.from({ length: 12 }, (_, index) => {
    const row = planMonthsResult.rows.find((item) => numeric(item.month) === index + 1)
    return {
      month: monthLabels[index],
      planned: numeric(row?.planned),
      completed: index < month ? numeric(row?.completed) : null,
    }
  })
  let cumulativePlan = 0
  let cumulativeCompleted = 0
  const planTrend = monthlyPlan.map((entry, index) => {
    cumulativePlan += entry.planned
    if (index < month) cumulativeCompleted += entry.completed ?? 0
    return {
      ...entry,
      plannedCumulative: annualPlan > 0 ? (cumulativePlan / annualPlan) * 100 : null,
      actualCumulative: index < month && annualPlan > 0 ? (cumulativeCompleted / annualPlan) * 100 : null,
    }
  })
  const incidentByMonth = new Map(incidentMonthsResult.rows.map((row) => [numeric(row.month), row]))
  const incidentTrend = monthLabels.map((label, index) => {
    const row = incidentByMonth.get(index + 1)
    return {
      month: label,
      lti: numeric(row?.lti),
      mtc: numeric(row?.mtc),
      fatalities: numeric(row?.fatalities),
      nearMisses: numeric(row?.near_misses),
    }
  }).slice(0, month)
  const firefighterCounts = extinguisherResult.rows.map((row) => ({
    equipmentType: row.equipment_type,
    total: numeric(row.total),
    expired: numeric(row.expired),
    urgent: numeric(row.urgent),
    upcoming: numeric(row.upcoming),
  }))

  res.json({
    success: true,
    data: {
      source: isDemo ? 'DEMONSTRATION_DATA' : 'LIVE_DATABASE',
      demo: isDemo,
      year,
      month,
      reportingDate: periodEnd,
      summary: {
        majorIncidents: null,
        majorIncidentStatus: 'PENDING_DEFINITION',
        totalIncidents: numeric(incident.total_incidents),
        nearMisses: numeric(incident.near_misses),
        trif,
        statutoryCompliance: percentage(numeric(certificateCounts.valid), numeric(certificateCounts.valid) + numeric(certificateCounts.expired) + numeric(certificateCounts.urgent) + numeric(certificateCounts.upcoming)),
        trainingCompliance: percentage(trainingCompleted, trainingPlanned),
        legalCompliance: percentage(numeric(legalCounts.compliant), applicableLegal),
        inspectionCompliance: percentage(numeric(inspectionCounts.completed), numeric(inspectionCounts.planned)),
        planImplementation: percentage(yearToDateCompleted, annualPlan),
        plannedHseActivities: yearToDatePlan,
        completedHseActivities: yearToDateCompleted,
        openCorrectiveActions: numeric(actionsResult.rows[0].open_actions),
        overdueActions: numeric(actionsResult.rows[0].overdue_actions),
        totalManhours,
        totalWorkingDays: numeric(statistics.working_days),
        averageManpower: statistics.average_manpower === null ? null : numeric(statistics.average_manpower),
        lostWorkdays: numeric(incident.lost_workdays),
      },
      incidentCounts,
      incidentTrend,
      incidentClassification: [
        ['LTI', incidentCounts.lti],
        ['MTC', incidentCounts.mtc],
        ['Fatality', incidentCounts.fatalities],
        ['FAC', incidentCounts.firstAidCases],
        ['Near miss', incidentCounts.nearMisses],
        ['Occupational illness', incidentCounts.occupationalIllnesses],
        ['Fire / explosion', incidentCounts.fireExplosions],
        ['Spill', incidentCounts.spills],
        ['Property damage', incidentCounts.propertyDamage],
        ['Environmental case', incidentCounts.environmentalCases],
      ].map(([category, count]) => ({ category, count })),
      planTrend,
      statutoryExpiry: {
        valid: numeric(certificateCounts.valid),
        upcoming: numeric(certificateCounts.upcoming),
        urgent: numeric(certificateCounts.urgent),
        expired: numeric(certificateCounts.expired),
      },
      trainingByCategory: trainingCategoriesResult.rows.map((row) => ({
        category: row.category,
        done: numeric(row.done),
      })),
      inspectionByType: inspectionTypesResult.rows.map((row) => ({
        inspectionType: row.inspection_type,
        completed: numeric(row.completed),
        planned: numeric(row.planned),
      })),
      legalCompliance: {
        compliant: numeric(legalCounts.compliant),
        nonCompliant: numeric(legalCounts.non_compliant),
        notApplicable: numeric(legalCounts.not_applicable),
      },
      fireExtinguishers: firefighterCounts,
    },
  })
})

router.get('/activity', requirePermission('audit.read'), async (req, res) => {
  const requestedLimit = Number(req.query.limit ?? 10)
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
    throw new AppError(400, 'Activity limit must be a positive integer', 'VALIDATION_ERROR')
  }
  const result = await pool.query(
    'SELECT action,entity_type,entity_id,created_at FROM audit_events ORDER BY created_at DESC LIMIT $1',
    [Math.min(25, requestedLimit)],
  )
  res.json({ success: true, data: result.rows })
})

export default router
