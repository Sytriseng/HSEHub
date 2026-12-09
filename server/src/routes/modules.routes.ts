import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { requireAuth, requireCsrf } from '../middleware/auth.js'
import { AppError } from '../middleware/error.js'

const router = Router()
router.use(requireAuth)

const modules = {
  incidents: { table: 'hse_incidents', permission: 'incidents', columns: ['incident_type','classification','incident_date','incident_time','location','department_id','site_id','persons_involved','description','immediate_action','investigation','root_cause','corrective_action','status','closed_at'] },
  inspections: { table: 'hse_inspections', permission: 'inspections', columns: ['title','scheduled_date','department_id','site_id','checklist','findings','risk_classification','status'] },
  hirarc: { table: 'hse_hirarc', permission: 'hirarc', columns: ['activity','hazard','likelihood','severity','existing_controls','additional_controls','residual_risk','responsible_user_id','review_date','department_id','site_id','status'] },
  'corrective-actions': { table: 'hse_corrective_actions', permission: 'incidents', columns: ['source_type','source_id','action_description','owner_user_id','target_date','priority','evidence','verification','status','closed_at','department_id'] },
  chemicals: { table: 'hse_chemicals', permission: 'chemicals', columns: ['chemical_name','supplier','sds_reference','sds_revision_date','storage_location','quantity','hazard_classification','chra_reference','department_id'] },
  waste: { table: 'hse_scheduled_waste', permission: 'scheduled_waste', columns: ['waste_code','description','accumulation_start_date','quantity','quantity_unit','storage_location','e_swis_reference','collection_records','consignment_records','status','department_id'] },
  training: { table: 'hse_training', permission: 'training', columns: ['course_name','training_date','expiry_date','employee_name','attendance','competency','certificate_reference','department_id'] },
  'fire-safety': { table: 'hse_fire_safety', permission: 'inspections', columns: ['equipment_name','equipment_type','location','inspection_due_date','inspection_status','fsm_reference','fso_reference','department_id'] },
  ptw: { table: 'hse_ptw', permission: 'ptw', columns: ['permit_type','work_location','work_description','risk_assessment','valid_from','valid_until','status','requested_by','approved_by','closure_notes','department_id'] },
  ppe: { table: 'hse_ppe', permission: 'inspections', columns: ['item_name','employee_name','issue_date','replacement_date','inspection_status','stock_quantity','department_id'] },
  audits: { table: 'hse_audits', permission: 'audit', columns: ['title','audit_date','checklist','findings','evidence','status','corrective_action_id','department_id','site_id'] },
} as const

export const moduleSchemas: Record<keyof typeof modules, z.ZodObject<any>> = {
  incidents:z.object({incident_type:z.enum(['INCIDENT','NEAR_MISS','INJURY','PROPERTY_DAMAGE']),classification:z.string().max(100).optional(),incident_date:z.string().date(),incident_time:z.string().optional(),location:z.string().trim().min(1).max(500),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),persons_involved:z.array(z.string()).optional(),description:z.string().trim().min(1).max(5000),immediate_action:z.string().max(5000).optional(),investigation:z.string().max(5000).optional(),root_cause:z.string().max(5000).optional(),corrective_action:z.string().max(5000).optional(),status:z.enum(['OPEN','IN_REVIEW','CLOSED']).optional(),closed_at:z.string().datetime().optional()}),
  inspections:z.object({title:z.string().trim().min(1).max(255),scheduled_date:z.string().date(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),checklist:z.array(z.unknown()).optional(),findings:z.string().max(5000).optional(),risk_classification:z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).optional(),status:z.enum(['SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED']).optional()}),
  hirarc:z.object({activity:z.string().trim().min(1).max(500),hazard:z.string().trim().min(1).max(500),likelihood:z.number().int().min(1).max(5),severity:z.number().int().min(1).max(5),existing_controls:z.string().max(5000).optional(),additional_controls:z.string().max(5000).optional(),residual_risk:z.string().max(500).optional(),responsible_user_id:z.string().uuid().optional(),review_date:z.string().date().optional(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional(),status:z.string().max(50).optional()}),
  'corrective-actions':z.object({source_type:z.string().trim().min(1).max(100),source_id:z.string().uuid().optional(),action_description:z.string().trim().min(1).max(5000),owner_user_id:z.string().uuid().optional(),target_date:z.string().date().optional(),priority:z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).optional(),evidence:z.array(z.unknown()).optional(),verification:z.string().max(5000).optional(),status:z.enum(['OPEN','IN_PROGRESS','PENDING_VERIFICATION','CLOSED']).optional(),closed_at:z.string().datetime().optional(),department_id:z.string().uuid().optional()}),
  chemicals:z.object({chemical_name:z.string().trim().min(1).max(255),supplier:z.string().max(255).optional(),sds_reference:z.string().max(255).optional(),sds_revision_date:z.string().date().optional(),storage_location:z.string().max(255).optional(),quantity:z.string().max(100).optional(),hazard_classification:z.string().max(255).optional(),chra_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  waste:z.object({waste_code:z.string().trim().min(1).max(100),description:z.string().trim().min(1).max(500),accumulation_start_date:z.string().date().optional(),quantity:z.number().nonnegative().optional(),quantity_unit:z.string().max(50).optional(),storage_location:z.string().max(255).optional(),e_swis_reference:z.string().max(255).optional(),collection_records:z.array(z.unknown()).optional(),consignment_records:z.array(z.unknown()).optional(),status:z.enum(['ACTIVE','COLLECTED','CLOSED']).optional(),department_id:z.string().uuid().optional()}),
  training:z.object({course_name:z.string().trim().min(1).max(255),training_date:z.string().date().optional(),expiry_date:z.string().date().optional(),employee_name:z.string().trim().min(1).max(255).optional(),attendance:z.enum(['REGISTERED','ATTENDED','ABSENT','CANCELLED']).optional(),competency:z.string().max(255).optional(),certificate_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  'fire-safety':z.object({equipment_name:z.string().trim().min(1).max(255),equipment_type:z.string().max(100).optional(),location:z.string().max(255).optional(),inspection_due_date:z.string().date().optional(),inspection_status:z.enum(['GOOD','DUE','OVERDUE','OUT_OF_SERVICE']).optional(),fsm_reference:z.string().max(255).optional(),fso_reference:z.string().max(255).optional(),department_id:z.string().uuid().optional()}),
  ptw:z.object({permit_type:z.string().trim().min(1).max(100),work_location:z.string().trim().min(1).max(255),work_description:z.string().max(5000).optional(),risk_assessment:z.string().max(5000).optional(),valid_from:z.string().datetime().optional(),valid_until:z.string().datetime().optional(),status:z.enum(['SUBMITTED','APPROVED','REJECTED','CLOSED','EXPIRED']).optional(),requested_by:z.string().uuid().optional(),approved_by:z.string().uuid().optional(),closure_notes:z.string().max(5000).optional(),department_id:z.string().uuid().optional()}),
  ppe:z.object({item_name:z.string().trim().min(1).max(255),employee_name:z.string().max(255).optional(),issue_date:z.string().date().optional(),replacement_date:z.string().date().optional(),inspection_status:z.enum(['GOOD','DUE','DAMAGED','REPLACED']).optional(),stock_quantity:z.number().int().nonnegative().optional(),department_id:z.string().uuid().optional()}),
  audits:z.object({title:z.string().trim().min(1).max(255),audit_date:z.string().date().optional(),checklist:z.array(z.unknown()).optional(),findings:z.string().max(5000).optional(),evidence:z.array(z.unknown()).optional(),status:z.enum(['SCHEDULED','IN_PROGRESS','COMPLETED','CLOSED','CANCELLED']).optional(),corrective_action_id:z.string().uuid().optional(),department_id:z.string().uuid().optional(),site_id:z.string().uuid().optional()}),
}

type ModuleKey = keyof typeof modules

function getConfig(key: string) {
  if (!(key in modules)) throw new AppError(404, 'HSE module not found', 'NOT_FOUND')
  return modules[key as ModuleKey]
}

function readPermission(config: { permission: string }): string {
  return config.permission === 'audit' ? 'audit.read' : config.permission === 'incidents' ? 'incidents.read' : `${config.permission}.manage`
}

const departmentScopedTables = new Set(['hse_incidents','hse_inspections','hse_hirarc','hse_chemicals','hse_training','hse_ppe','hse_audits','hse_corrective_actions','hse_ptw','hse_scheduled_waste','hse_fire_safety'])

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
  const page = Math.max(1, Number(req.query.page ?? 1)); const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25))); const offset=(page-1)*limit
  const params: unknown[]=[limit,offset]
  let where=''; const scopeParams: unknown[]=[]
  const supportsDepartmentScope=departmentScopedTables.has(config.table)
  if (supportsDepartmentScope && req.query.departmentId) { scopeParams.push(String(req.query.departmentId)); where=` WHERE department_id=$${scopeParams.length}` }
  if (supportsDepartmentScope && !req.auth.permissions.includes('*') && req.auth.departmentId) {
    scopeParams.push(req.auth.departmentId)
    where += `${where ? ' AND' : ' WHERE'} department_id=$${scopeParams.length}`
  }
  const countParams=[...scopeParams]
  const count=await pool.query(`SELECT count(*)::int total FROM ${config.table}${where}`,countParams)
  const result=await pool.query(`SELECT * FROM ${config.table}${where} ORDER BY created_at DESC LIMIT $${scopeParams.length+1} OFFSET $${scopeParams.length+2}`, [...scopeParams,...params])
  res.json({ success:true,data:result.rows,pagination:{page,limit,total:count.rows[0].total} })
})

router.get('/:module/:id', async (req,res) => {
  if (!req.auth) throw new AppError(401,'Authentication required','UNAUTHENTICATED')
  const config=getConfig(String(req.params.module))
  assertDepartmentAssignment(config, req)
  const permission=readPermission(config)
  if (!req.auth.permissions.includes('*') && !req.auth.permissions.includes(permission)) throw new AppError(403,'Insufficient permission','FORBIDDEN')
  z.string().uuid().parse(String(req.params.id))
  const scope=departmentScope(config,req)
  const scopeClause=scope.values.length ? ' AND department_id=$2' : ''
  const result=await pool.query(`SELECT * FROM ${config.table} WHERE id=$1${scopeClause}`,[String(req.params.id),...scope.values])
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
  if (departmentScopedTables.has(config.table) && req.auth.departmentId) body.department_id=req.auth.departmentId
  const entries=Object.entries(body).filter(([key])=>config.columns.includes(key as never))
  if (!entries.length) throw new AppError(400,'No valid record fields supplied','VALIDATION_ERROR')
  const columns=['created_by',...entries.map(([key])=>key)]
  const values=[req.auth.id,...entries.map(([,value])=>value)]
  const canCreateBy=config.table==='hse_audits'||config.table==='hse_incidents'||config.table==='hse_inspections'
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
  const body=moduleSchemas[String(req.params.module) as ModuleKey].partial().parse(req.body)
  if (departmentScopedTables.has(config.table) && req.auth.departmentId) body.department_id=req.auth.departmentId
  const entries=Object.entries(body).filter(([key])=>config.columns.includes(key as never))
  if (!entries.length) throw new AppError(400,'No valid record fields supplied','VALIDATION_ERROR')
  const sets=entries.map(([key],i)=>`${key}=$${i+1}`)
  const values=entries.map(([,value])=>value)
  values.push(String(req.params.id))
  const scopeValues=departmentScopedTables.has(config.table)&&req.auth.departmentId ? [req.auth.departmentId] : []
  const scopeClause=scopeValues.length ? ` AND department_id=$${values.length}` : ''
  if (scopeValues.length) values.push(scopeValues[0])
  const idParam=scopeValues.length ? values.length-1 : values.length
  const result=await pool.query(`UPDATE ${config.table} SET ${sets.join(',')},updated_at=now() WHERE id=$${idParam}${scopeClause} RETURNING *`,values)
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
  const deleteValues: unknown[]=[String(req.params.id)]
  const deleteScope=departmentScopedTables.has(config.table)&&req.auth.departmentId ? ' AND department_id=$2' : ''
  if (deleteScope) deleteValues.push(req.auth.departmentId)
  const result=await pool.query(`DELETE FROM ${config.table} WHERE id=$1${deleteScope} RETURNING id`,deleteValues)
  if (!result.rows[0]) throw new AppError(404,'Record not found','NOT_FOUND')
  await pool.query(`INSERT INTO audit_events(actor_user_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)`,[req.auth.id,`${String(req.params.module)}.delete`,String(req.params.module),String(req.params.id)])
  res.json({success:true})
})

export default router
