import { Router, type Request } from 'express'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { requireAuth, requireCsrf } from '../middleware/auth.js'
import { AppError } from '../middleware/error.js'

const router = Router()
router.use(requireAuth)

const modules = {
  incidents: { table: 'hse_incidents', permission: 'incidents', yearColumn: 'incident_date', columns: ['incident_type','classification','statistic_category','lost_workdays','incident_date','incident_time','location','department_id','site_id','persons_involved','description','immediate_action','investigation','root_cause','corrective_action','status','closed_at'] },
  inspections: { table: 'hse_inspections', permission: 'inspections', yearColumn: 'scheduled_date', columns: ['title','scheduled_date','department_id','site_id','checklist','findings','risk_classification','status'] },
  hirarc: { table: 'hse_hirarc', permission: 'hirarc', yearColumn: 'review_date', columns: ['activity','hazard','likelihood','severity','existing_controls','additional_controls','residual_risk','responsible_user_id','review_date','department_id','site_id','status'] },
  'corrective-actions': { table: 'hse_corrective_actions', permission: 'incidents', yearColumn: 'target_date', columns: ['source_type','source_id','action_description','owner_user_id','target_date','priority','evidence','verification','status','closed_at','department_id'] },
  chemicals: { table: 'hse_chemicals', permission: 'chemicals', yearColumn: 'sds_revision_date', columns: ['chemical_name','supplier','sds_reference','sds_revision_date','storage_location','quantity','hazard_classification','chra_reference','department_id'] },
  waste: { table: 'hse_scheduled_waste', permission: 'scheduled_waste', yearColumn: 'accumulation_start_date', columns: ['waste_code','description','accumulation_start_date','quantity','quantity_unit','storage_location','e_swis_reference','collection_records','consignment_records','status','department_id'] },
  training: { table: 'hse_training', permission: 'training', yearColumn: 'training_date', columns: ['course_name','training_category','training_date','expiry_date','employee_name','attendance','competency','certificate_reference','department_id'] },
  'fire-safety': { table: 'hse_fire_safety', permission: 'inspections', yearColumn: 'inspection_due_date', columns: ['equipment_name','equipment_type','location','inspection_due_date','inspection_status','fsm_reference','fso_reference','department_id'] },
  ptw: { table: 'hse_ptw', permission: 'ptw', yearColumn: 'valid_from', columns: ['permit_type','work_location','work_description','risk_assessment','valid_from','valid_until','status','requested_by','approved_by','closure_notes','department_id'] },
  ppe: { table: 'hse_ppe', permission: 'inspections', yearColumn: 'issue_date', columns: ['item_name','employee_name','issue_date','replacement_date','inspection_status','stock_quantity','department_id'] },
  audits: { table: 'hse_audits', permission: 'audit', yearColumn: 'audit_date', columns: ['title','audit_date','checklist','findings','evidence','status','corrective_action_id','department_id','site_id'] },
  statistics: { table: 'hse_monthly_statistics', permission: 'hse_statistics', yearColumn: 'report_year', yearIsNumeric: true, columns: ['report_year','report_month','department_id','manpower','working_days','overtime_hours','total_manhours','notes'] },
  'plan-entries': { table: 'hse_plan_entries', permission: 'hse_plan', yearColumn: 'plan_year', yearIsNumeric: true, columns: ['plan_year','plan_month','department_id','program_name','category','responsibility','frequency','planned_count','completed_count','remarks'] },
  'statutory-certificates': { table: 'hse_statutory_certificates', permission: 'statutory_certificates', yearColumn: 'expiry_date', columns: ['department_id','category','item_name','certificate_number','authority','issue_date','expiry_date','record_status','remarks'] },
  'fire-extinguishers': { table: 'hse_fire_extinguisher_assets', permission: 'fire_extinguishers', yearColumn: 'expiry_date', columns: ['department_id','equipment_number','batch','equipment_type','serial_number','manufacture_date','expiry_date','location','tracking_status','ten_year_status','remarks'] },
  'fire-extinguisher-inspections': { table: 'hse_fire_extinguisher_inspections', permission: 'fire_extinguishers', yearColumn: 'inspection_date', columns: ['asset_id','department_id','inspection_date','inspector_name','result','remarks'] },
  'machinery-certificates': { table: 'hse_machinery_certificates', permission: 'machinery', yearColumn: 'expiry_date', columns: ['department_id','equipment_name','certificate_type','dosh_number','expiry_date','record_status','remarks'] },
  'legal-compliance': { table: 'hse_legal_obligations', permission: 'legal_compliance', yearColumn: 'expiry_date', columns: ['department_id','legislation','obligation','description','retention_period','start_date','expiry_date','person_in_charge','compliance_status','remarks'] },
} as const

export const moduleSchemas: Record<keyof typeof modules, z.ZodObject<any>> = {
  incidents:z.object({incident_type:z.enum(['INCIDENT','NEAR_MISS','INJURY','PROPERTY_DAMAGE']),classification:z.string().max(100).optional(),statistic_category:z.enum(['LTI','MTC','FATALITY','FAC','OCCUPATIONAL_ILLNESS','FIRE_EXPLOSION','SPILL','PROPERTY_DAMAGE','NEAR_MISS','ENVIRONMENTAL_CASE']).optional(),lost_workdays:z.number().int().nonnegative().optional(),incident_date:z.string().date(),incident_time:z.string().optional(),location:z.string().trim().min(1).max(500),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),persons_involved:z.array(z.string()).optional(),description:z.string().trim().min(1).max(5000),immediate_action:z.string().max(5000).optional(),investigation:z.string().max(5000).optional(),root_cause:z.string().max(5000).optional(),corrective_action:z.string().max(5000).optional(),status:z.enum(['OPEN','IN_REVIEW','CLOSED']).optional(),closed_at:z.string().datetime().optional()}),
  inspections:z.object({title:z.string().trim().min(1).max(255),scheduled_date:z.string().date(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),checklist:z.array(z.unknown()).optional(),findings:z.string().max(5000).optional(),risk_classification:z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).optional(),status:z.enum(['SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED']).optional()}),
  hirarc:z.object({activity:z.string().trim().min(1).max(500),hazard:z.string().trim().min(1).max(500),likelihood:z.number().int().min(1).max(5),severity:z.number().int().min(1).max(5),existing_controls:z.string().max(5000).optional(),additional_controls:z.string().max(5000).optional(),residual_risk:z.string().max(500).optional(),responsible_user_id:z.string().uuid().optional(),review_date:z.string().date().optional(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),status:z.string().max(50).optional()}),
  'corrective-actions':z.object({source_type:z.string().trim().min(1).max(100),source_id:z.string().uuid().optional(),action_description:z.string().trim().min(1).max(5000),owner_user_id:z.string().uuid().optional(),target_date:z.string().date().optional(),priority:z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).optional(),evidence:z.array(z.unknown()).optional(),verification:z.string().max(5000).optional(),status:z.enum(['OPEN','IN_PROGRESS','PENDING_VERIFICATION','CLOSED']).optional(),closed_at:z.string().datetime().optional(),department_id:z.string().uuid().optional()}),
  chemicals:z.object({chemical_name:z.string().trim().min(1).max(255),supplier:z.string().max(255).optional(),sds_reference:z.string().max(255).optional(),sds_revision_date:z.string().date().optional(),storage_location:z.string().max(255).optional(),quantity:z.string().max(100).optional(),hazard_classification:z.string().max(255).optional(),chra_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  waste:z.object({waste_code:z.string().trim().min(1).max(100),description:z.string().trim().min(1).max(500),accumulation_start_date:z.string().date().optional(),quantity:z.number().nonnegative().optional(),quantity_unit:z.string().max(50).optional(),storage_location:z.string().max(255).optional(),e_swis_reference:z.string().max(255).optional(),collection_records:z.array(z.unknown()).optional(),consignment_records:z.array(z.unknown()).optional(),status:z.enum(['ACTIVE','COLLECTED','CLOSED']).optional(),department_id:z.string().uuid().optional()}),
  training:z.object({course_name:z.string().trim().min(1).max(255),training_category:z.enum(['INDUCTION','MANDATORY','AWARENESS','COMPETENCY']).optional(),training_date:z.string().date().optional(),expiry_date:z.string().date().optional(),employee_name:z.string().trim().min(1).max(255).optional(),attendance:z.enum(['REGISTERED','ATTENDED','ABSENT','CANCELLED']).optional(),competency:z.string().max(255).optional(),certificate_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  'fire-safety':z.object({equipment_name:z.string().trim().min(1).max(255),equipment_type:z.string().max(100).optional(),location:z.string().max(255).optional(),inspection_due_date:z.string().date().optional(),inspection_status:z.enum(['GOOD','DUE','OVERDUE','OUT_OF_SERVICE']).optional(),fsm_reference:z.string().max(255).optional(),fso_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  ptw:z.object({permit_type:z.string().trim().min(1).max(100),work_location:z.string().trim().min(1).max(255),work_description:z.string().max(5000).optional(),risk_assessment:z.string().max(5000).optional(),valid_from:z.string().datetime().optional(),valid_until:z.string().datetime().optional(),status:z.enum(['SUBMITTED','APPROVED','REJECTED','CLOSED','EXPIRED']).optional(),requested_by:z.string().uuid().optional(),approved_by:z.string().uuid().optional(),closure_notes:z.string().max(5000).optional(),department_id:z.string().uuid().optional()}),
  ppe:z.object({item_name:z.string().trim().min(1).max(255),employee_name:z.string().max(255).optional(),issue_date:z.string().date().optional(),replacement_date:z.string().date().optional(),inspection_status:z.enum(['GOOD','DUE','DAMAGED','REPLACED']).optional(),stock_quantity:z.number().int().nonnegative().optional(),department_id:z.string().uuid().optional()}),
  audits:z.object({title:z.string().trim().min(1).max(255),audit_date:z.string().date().optional(),checklist:z.array(z.unknown()).optional(),findings:z.string().max(5000).optional(),evidence:z.array(z.unknown()).optional(),status:z.enum(['SCHEDULED','IN_PROGRESS','COMPLETED','CLOSED','CANCELLED']).optional(),corrective_action_id:z.string().uuid().optional(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional()}),
  statistics:z.object({report_year:z.number().int().min(2000).max(2200),report_month:z.number().int().min(1).max(12),department_id:z.string().uuid().optional(),manpower:z.number().nonnegative(),working_days:z.number().nonnegative(),overtime_hours:z.number().nonnegative().optional(),total_manhours:z.number().nonnegative(),notes:z.string().max(5000).optional()}),
  'plan-entries':z.object({plan_year:z.number().int().min(2000).max(2200),plan_month:z.number().int().min(1).max(12),department_id:z.string().uuid().optional(),program_name:z.string().trim().min(1).max(255),category:z.enum(['MANAGEMENT_LEADERSHIP','MOBILIZATION','HSE_INSPECTION','COMPLIANCE_AUDIT','TRAINING_AWARENESS','RISK_MANAGEMENT','PERFORMANCE_MONITORING','ENVIRONMENTAL']),responsibility:z.string().max(255).optional(),frequency:z.string().max(100).optional(),planned_count:z.number().nonnegative(),completed_count:z.number().nonnegative(),remarks:z.string().max(5000).optional()}),
  'statutory-certificates':z.object({department_id:z.string().uuid().optional(),category:z.string().trim().min(1).max(255),item_name:z.string().trim().min(1).max(255),certificate_number:z.string().max(255).optional(),authority:z.string().max(255).optional(),issue_date:z.string().date().optional(),expiry_date:z.string().date().optional(),record_status:z.enum(['ACTIVE','EXEMPT','NOT_APPLICABLE']).optional(),remarks:z.string().max(5000).optional()}),
  'fire-extinguishers':z.object({department_id:z.string().uuid().optional(),equipment_number:z.string().trim().min(1).max(100),batch:z.string().max(100).optional(),equipment_type:z.string().trim().min(1).max(100),serial_number:z.string().max(100).optional(),manufacture_date:z.string().date().optional(),expiry_date:z.string().date().optional(),location:z.string().trim().min(1).max(255),tracking_status:z.string().max(100).optional(),ten_year_status:z.string().max(100).optional(),remarks:z.string().max(5000).optional()}),
  'fire-extinguisher-inspections':z.object({asset_id:z.string().uuid(),department_id:z.string().uuid().optional(),inspection_date:z.string().date(),inspector_name:z.string().max(255).optional(),result:z.enum(['PASS','FAIL','ACTION_REQUIRED']),remarks:z.string().max(5000).optional()}),
  'machinery-certificates':z.object({department_id:z.string().uuid().optional(),equipment_name:z.string().trim().min(1).max(255),certificate_type:z.enum(['PMA','PMT']),dosh_number:z.string().max(255).optional(),expiry_date:z.string().date().optional(),record_status:z.enum(['ACTIVE','EXEMPT','NOT_APPLICABLE']).optional(),remarks:z.string().max(5000).optional()}),
  'legal-compliance':z.object({department_id:z.string().uuid().optional(),legislation:z.string().trim().min(1).max(500),obligation:z.string().trim().min(1).max(500),description:z.string().max(5000).optional(),retention_period:z.string().max(255).optional(),start_date:z.string().date().optional(),expiry_date:z.string().date().optional(),person_in_charge:z.string().max(255).optional(),compliance_status:z.enum(['YES','NO','N/A']),remarks:z.string().max(5000).optional()}),
}

type ModuleKey = keyof typeof modules

function getConfig(key: string) {
  if (!(key in modules)) throw new AppError(404, 'HSE module not found', 'NOT_FOUND')
  return modules[key as ModuleKey]
}

function readPermission(config: { permission: string }): string {
  return config.permission === 'audit' ? 'audit.read' : config.permission === 'incidents' ? 'incidents.read' : `${config.permission}.manage`
}

const departmentScopedTables = new Set(['hse_incidents','hse_inspections','hse_hirarc','hse_chemicals','hse_training','hse_ppe','hse_audits','hse_corrective_actions','hse_ptw','hse_scheduled_waste','hse_fire_safety','hse_monthly_statistics','hse_plan_entries','hse_statutory_certificates','hse_fire_extinguisher_assets','hse_fire_extinguisher_inspections','hse_machinery_certificates','hse_legal_obligations'])

function isDemoDataset(req: Request): boolean {
  const dataset = req.query.dataset
  if (dataset === undefined || dataset === 'actual') return false
  if (dataset === 'demo') return true
  throw new AppError(400, 'Dataset must be actual or demo', 'VALIDATION_ERROR')
}

function parsePageNumber(value: unknown, fallback: number, maximum = Number.MAX_SAFE_INTEGER): number {
  if (value === undefined) return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new AppError(400, 'Pagination parameters are invalid', 'VALIDATION_ERROR')
  }
  return parsed
}

function parseYear(value: unknown): number | undefined {
  if (value === undefined || value === '') return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2200) {
    throw new AppError(400, 'Year must be between 2000 and 2200', 'VALIDATION_ERROR')
  }
  return parsed
}

function departmentScope(config: { table: string }, req: any, alias = '') {
  const prefix = alias ? `${alias}.` : ''
  if (!departmentScopedTables.has(config.table)) return { clause: '', values: [] as unknown[] }
  if (req.auth.permissions.includes('*') || !req.auth.departmentId) return { clause: '', values: [] as unknown[] }
  return { clause: ` ${prefix}department_id=$1`, values: [req.auth.departmentId] }
}

function writePermission(config: { permission: string }, update = false): string {
  if (config.permission === 'incidents') return update ? 'incidents.update' : 'incidents.create'
  return `${config.permission}.manage`
}

function assertDepartmentAssignment(config: { table: string }, req: Express.Request): void {
  if (
    departmentScopedTables.has(config.table)
    && !req.auth?.permissions.includes('*')
    && !req.auth?.departmentId
  ) {
    throw new AppError(403, 'A department assignment is required for this HSE module', 'DEPARTMENT_ASSIGNMENT_REQUIRED')
  }
}

router.get('/:module', async (req, res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config = getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission = readPermission(config)
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403, 'Insufficient permission', 'FORBIDDEN')
  const page = parsePageNumber(req.query.page, 1)
  const limit = parsePageNumber(req.query.limit, 25, 100)
  const offset = (page - 1) * limit
  const isDemo = isDemoDataset(req)
  const values: unknown[] = [isDemo]
  let where = ' WHERE is_demo=$1'
  const supportsDepartmentScope=departmentScopedTables.has(config.table)
  if (supportsDepartmentScope && req.query.departmentId) {
    const requestedDepartmentId = z.string().uuid().parse(String(req.query.departmentId))
    values.push(requestedDepartmentId)
    where += ` AND department_id=$${values.length}`
  }
  if (supportsDepartmentScope && !req.auth.permissions.includes('*') && req.auth.departmentId) {
    values.push(req.auth.departmentId)
    where += ` AND department_id=$${values.length}`
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 200) throw new AppError(400, 'Search text must be 200 characters or fewer', 'VALIDATION_ERROR')
  if (search) {
    values.push(`%${search}%`)
    const searchParameter = `$${values.length}`
    const searchColumns = config.columns
    where += ` AND (${searchColumns.map((column) => `COALESCE(${column}::text, '') ILIKE ${searchParameter}`).join(' OR ')})`
  }
  const year = parseYear(req.query.year)
  if (year !== undefined) {
    const yearColumn = config.yearColumn
    if (!yearColumn) throw new AppError(400, 'Year filtering is not available for this module', 'VALIDATION_ERROR')
    values.push(year)
    const yearParameter = `$${values.length}`
    where += 'yearIsNumeric' in config && config.yearIsNumeric
      ? ` AND ${yearColumn}=${yearParameter}`
      : ` AND ${yearColumn} >= make_date(${yearParameter}::int, 1, 1) AND ${yearColumn} < make_date(${yearParameter}::int + 1, 1, 1)`
  }
  const count = await pool.query(`SELECT count(*)::int total FROM ${config.table}${where}`, values)
  const pageValues = [...values, limit, offset]
  const result = await pool.query(
    `SELECT * FROM ${config.table}${where} ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    pageValues,
  )
  res.json({ success:true,data:result.rows,pagination:{page,limit,total:count.rows[0].total} })
})

router.get('/:module/:id', async (req,res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config=getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission=readPermission(config)
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403,'Insufficient permission','FORBIDDEN')
  z.string().uuid().parse(String(req.params.id))
  const isDemo = isDemoDataset(req)
  const scope=departmentScope(config,req)
  const scopeValues = scope.values.length ? [...scope.values] : []
  const scopeClause = scopeValues.length ? ' AND department_id=$3' : ''
  const result = await pool.query(
    `SELECT * FROM ${config.table} WHERE id=$1 AND is_demo=$2${scopeClause}`,
    [String(req.params.id), isDemo, ...scopeValues],
  )
  if (!result.rows[0]) throw new AppError(404,'Record not found','NOT_FOUND')
  res.json({success:true,data:result.rows[0]})
})

router.post('/:module', requireCsrf, async (req,res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config=getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission=writePermission(config)
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403,'Insufficient permission','FORBIDDEN')
  const body=moduleSchemas[String(req.params.module) as ModuleKey].parse(req.body)
  const isDemo = isDemoDataset(req)
  if (departmentScopedTables.has(config.table) && req.auth.departmentId) body.department_id=req.auth.departmentId
  const entries=Object.entries(body).filter(([key])=>config.columns.includes(key as never))
  if (!entries.length) throw new AppError(400,'No valid record fields supplied','VALIDATION_ERROR')
  entries.push(['is_demo', isDemo])
  const columns=['created_by',...entries.map(([key])=>key)]
  const values=[req.auth.id,...entries.map(([,value])=>value)]
  const canCreateBy=config.table==='hse_audits'||config.table==='hse_incidents'||config.table==='hse_inspections'
    || config.table === 'hse_monthly_statistics' || config.table === 'hse_plan_entries'
    || config.table === 'hse_statutory_certificates' || config.table === 'hse_fire_extinguisher_assets'
    || config.table === 'hse_fire_extinguisher_inspections' || config.table === 'hse_machinery_certificates'
    || config.table === 'hse_legal_obligations'
  const finalColumns=canCreateBy ? columns : entries.map(([key])=>key)
  const finalValues=canCreateBy ? values : entries.map(([,value])=>value)
  const finalPlaceholders=finalValues.map((_,i)=>`$${i+1}`)
  const result=await pool.query(`INSERT INTO ${config.table} (${finalColumns.join(',')}) VALUES (${finalPlaceholders.join(',')}) RETURNING *`,finalValues)
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id,details) VALUES($1,$2,$3,$4,$5)`,[req.auth.id,`${String(req.params.module)}.create`,String(req.params.module),result.rows[0].id,JSON.stringify({})])
  res.status(201).json({success:true,data:result.rows[0]})
})

router.patch('/:module/:id', requireCsrf, async (req,res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config=getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission=writePermission(config,true)
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403,'Insufficient permission','FORBIDDEN')
  z.string().uuid().parse(String(req.params.id))
  const isDemo = isDemoDataset(req)
  const body=moduleSchemas[String(req.params.module) as ModuleKey].partial().parse(req.body)
  if (departmentScopedTables.has(config.table) && req.auth.departmentId) body.department_id=req.auth.departmentId
  const entries=Object.entries(body).filter(([key])=>config.columns.includes(key as never))
  if (!entries.length) throw new AppError(400,'No valid record fields supplied','VALIDATION_ERROR')
  const sets=entries.map(([key],i)=>`${key}=$${i+1}`)
  const values=entries.map(([,value])=>value)
  values.push(String(req.params.id))
  const idParameter = values.length
  values.push(isDemo)
  const datasetParameter = values.length
  const scopeValues = departmentScopedTables.has(config.table) && req.auth.departmentId ? [req.auth.departmentId] : []
  const scopeClause = scopeValues.length ? ` AND department_id=$${values.length + 1}` : ''
  values.push(...scopeValues)
  const result=await pool.query(
    `UPDATE ${config.table} SET ${sets.join(',')},updated_at=now() WHERE id=$${idParameter} AND is_demo=$${datasetParameter}${scopeClause} RETURNING *`,
    values,
  )
  if (!result.rows[0]) throw new AppError(404,'Record not found','NOT_FOUND')
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)`,[req.auth.id,`${String(req.params.module)}.update`,String(req.params.module),String(req.params.id)])
  res.json({success:true,data:result.rows[0]})
})

router.delete('/:module/:id', requireCsrf, async (req,res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config=getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission=config.permission==='incidents'?'incidents.delete':`${config.permission}.manage`
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403,'Insufficient permission','FORBIDDEN')
  z.string().uuid().parse(String(req.params.id))
  const isDemo = isDemoDataset(req)
  const deleteValues: unknown[]=[String(req.params.id), isDemo]
  const deleteScope=departmentScopedTables.has(config.table)&&req.auth.departmentId ? ' AND department_id=$3' : ''
  if (deleteScope) deleteValues.push(req.auth.departmentId)
  const result=await pool.query(`DELETE FROM ${config.table} WHERE id=$1 AND is_demo=$2${deleteScope} RETURNING id`,deleteValues)
  if (!result.rows[0]) throw new AppError(404,'Record not found','NOT_FOUND')
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)`,[req.auth.id,`${String(req.params.module)}.delete`,String(req.params.module),String(req.params.id)])
  res.json({success:true})
})

export default router
