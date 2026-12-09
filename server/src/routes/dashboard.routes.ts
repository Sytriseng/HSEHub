import { Router } from 'express'
import { pool } from '../database/pool.js'
import { requireAuth, requirePermission } from '../middleware/auth.js'

const router=Router(); router.use(requireAuth,requirePermission('dashboard.read'))

router.get('/kpis',async(req,res)=>{
 const params:unknown[]=[]; let scope='';
 if(!req.auth?.permissions.includes('*')&&req.auth?.departmentId){params.push(req.auth.departmentId);scope=' WHERE department_id=$1'}
 const incident=await pool.query(`SELECT count(*)::int total FROM hse_incidents${scope}`,params)
 const nearMiss=await pool.query(`SELECT count(*)::int total FROM hse_incidents${scope}${scope?' AND':' WHERE'} incident_type='NEAR_MISS'`,params)
 const ca=await pool.query(`SELECT count(*)::int total FROM hse_corrective_actions WHERE status!='CLOSED'${scope?' AND department_id=$1':''}`,params)
 const overdue=await pool.query(`SELECT count(*)::int total FROM hse_corrective_actions WHERE status!='CLOSED' AND target_date < current_date${scope?' AND department_id=$1':''}`,params)
 const training=await pool.query(`SELECT count(*)::int total FROM hse_training WHERE expiry_date IS NULL OR expiry_date>=current_date${scope?' AND department_id=$1':''}`,params)
 const inspections=await pool.query(`SELECT count(*)::int total FROM hse_inspections WHERE status='COMPLETED'${scope?' AND department_id=$1':''}`,params)
 res.json({success:true,data:{totalIncidents:incident.rows[0].total,nearMisses:nearMiss.rows[0].total,openCorrectiveActions:ca.rows[0].total,overdueActions:overdue.rows[0].total,inspectionCompliance:inspections.rows[0].total,trainingCompliance:training.rows[0].total,source:'LIVE_DATABASE',demo:false}})
})

router.get('/activity',requirePermission('audit.read'),async(req,res)=>{
 const result=await pool.query(`SELECT action,entity_type,entity_id,created_at FROM audit_events ORDER BY created_at DESC LIMIT $1`,[Math.min(25,Math.max(1,Number(req.query.limit??10)))])
 res.json({success:true,data:result.rows})
})
export default router
