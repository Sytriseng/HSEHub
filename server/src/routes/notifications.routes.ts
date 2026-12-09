import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { requireAuth, requireCsrf } from '../middleware/auth.js'

const router=Router(); router.use(requireAuth)
router.get('/',async(req,res)=>{const result=await pool.query('SELECT * FROM hse_notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2',[req.auth?.id,Math.min(100,Number(req.query.limit??25))]);res.json({success:true,data:result.rows})})
router.post('/:id/read',requireCsrf,async(req,res)=>{
 z.string().uuid().parse(String(req.params.id))
 const result=await pool.query('UPDATE hse_notifications SET read_at=now() WHERE id=$1 AND user_id=$2 RETURNING id',[String(req.params.id),req.auth?.id])
 if(!result.rows[0]) { res.status(404).json({success:false,code:'NOT_FOUND',message:'Notification not found'}); return }
 res.json({success:true})
})
router.get('/preferences',async(req,res)=>{const result=await pool.query('SELECT * FROM hse_notification_preferences WHERE user_id=$1',[req.auth?.id]);res.json({success:true,data:result.rows[0]??{in_app:true,email:false,teams:false}})})
router.put('/preferences',requireCsrf,async(req,res)=>{const body=z.object({in_app:z.boolean(),email:z.boolean(),teams:z.boolean()}).parse(req.body);await pool.query(`INSERT INTO hse_notification_preferences(user_id,in_app,email,teams,updated_at) VALUES($1,$2,$3,$4,now()) ON CONFLICT(user_id) DO UPDATE SET in_app=EXCLUDED.in_app,email=EXCLUDED.email,teams=EXCLUDED.teams,updated_at=now()`,[req.auth?.id,body.in_app,body.email,body.teams]);res.json({success:true,data:body})})
export default router
