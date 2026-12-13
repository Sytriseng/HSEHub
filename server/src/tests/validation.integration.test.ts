import fs from 'node:fs/promises'
import path from 'node:path'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../config/index.js'
import { moduleSchemas } from '../routes/modules.routes.js'
import { MockStorageAdapter } from '../onedrive/mock.js'
import { NotConfiguredSharePointAdapter } from '../sharepoint/adapter.js'
import { requirePermission } from '../middleware/auth.js'

const app=createApp()

describe('migration ordering and validation',()=>{
 it('loads migrations in numeric filename order with no duplicate prefixes',async()=>{
  const directory=path.resolve(process.cwd(),'migrations')
  const files=(await fs.readdir(directory)).filter(file=>file.endsWith('.sql')).sort()
  expect(files).toEqual(['001_phase2_foundation.sql','002_auth_rbac.sql','003_hse_modules.sql','004_security_and_microsoft.sql','005_department_isolation.sql','006_hse_dashboard_reporting.sql'])
 })

 it('keeps migrations additive and the runner transactional/idempotent',async()=>{
  const directory=path.resolve(process.cwd(),'migrations')
  const files=(await fs.readdir(directory)).filter(file=>file.endsWith('.sql')).sort()
  for(const file of files){
   const sql=await fs.readFile(path.join(directory,file),'utf8')
   expect(sql).not.toMatch(/^\s*(DROP|TRUNCATE|DELETE)\s/im)
   expect(sql).toMatch(/IF NOT EXISTS|ON CONFLICT/i)
  }
  const runner=await fs.readFile(path.resolve(process.cwd(),'src/database/migrate.ts'),'utf8')
  expect(runner).toContain('schema_migrations')
  expect(runner).toContain('pg_advisory_lock')
  expect(runner).toContain("'BEGIN'")
  expect(runner).toContain("'COMMIT'")
  expect(runner).toContain("'ROLLBACK'")
 })

 it('validates representative payloads for all eight API-backed modules',()=>{
  const payloads={incidents:{incident_type:'NEAR_MISS',incident_date:'2026-12-09',location:'Warehouse',description:'Test only'},inspections:{title:'Routine inspection',scheduled_date:'2026-12-09'},hirarc:{activity:'Testing',hazard:'Test hazard',likelihood:2,severity:3},chemicals:{chemical_name:'Demo chemical'},training:{course_name:'Demo course'},ptw:{permit_type:'Hot work',work_location:'Demo site'},ppe:{item_name:'Safety helmet'},'fire-safety':{equipment_name:'Demo extinguisher'}}
  for(const [module,payload] of Object.entries(payloads))expect(moduleSchemas[module as keyof typeof moduleSchemas].safeParse(payload).success).toBe(true)
 })

 it('rejects invalid HIRARC risk values',()=>{
  expect(moduleSchemas.hirarc.safeParse({activity:'Test',hazard:'Test',likelihood:0,severity:6}).success).toBe(false)
 })
})

describe('security integration boundaries',()=>{
 it('fails Microsoft authorize safely when credentials are absent',async()=>{
  const response=await request(app).post('/api/v1/microsoft/authorize')
  expect(response.status).toBe(503)
  expect(response.body.code).toBe('MICROSOFT_NOT_CONFIGURED')
 })

 it('lists mock OneDrive documents without Microsoft credentials',()=>{
  const adapter=new MockStorageAdapter()
  expect(adapter.mode).toBe('mock')
  expect(adapter.list().some(file=>file.id==='demo-1')).toBe(true)
 })

 it('prevents SharePoint operations without configuration',async()=>{
  const adapter=new NotConfiguredSharePointAdapter()
  await expect(adapter.list('site','list')).rejects.toThrow('not configured')
 })

 it('denies audit activity to a dashboard-only role',()=>{
  const middleware=requirePermission('audit.read')
  const req={auth:{permissions:['dashboard.read']}} as any
  let status=200
  const res={status(code:number){status=code;return this},json(){return this}} as any
  let next=false
  middleware(req,res,()=>{next=true})
  expect(status).toBe(403)
  expect(next).toBe(false)
 })

 it('rejects unauthenticated dashboard and notification APIs',async()=>{
  const dashboard=await request(app).get('/api/v1/dashboard/kpis')
  const notifications=await request(app).get('/api/v1/notifications')
  expect(dashboard.status).toBe(401)
  expect(notifications.status).toBe(401)
 })
})
