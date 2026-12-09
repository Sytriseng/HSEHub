import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireAuth, requireCsrf, requirePermission } from '../middleware/auth.js'
import { AppError } from '../middleware/error.js'
import { env } from '../config/env.js'

const router=Router(); router.use(requireAuth)

const mockFiles = new Map<string,{id:string;name:string;size:number;contentType:string;folder:string}>([
 ['demo-1',{id:'demo-1',name:'HSE-demo-policy.pdf',size:1024,contentType:'application/pdf',folder:'HSE/Demo'}],
])

router.get('/status',requirePermission('documents.read'),(_req,res)=>{
 const configured=Boolean(env.MICROSOFT_CLIENT_ID&&env.MICROSOFT_CLIENT_SECRET&&env.MICROSOFT_TENANT_ID)
 const effectiveMode=env.STORAGE_MODE==='mock'||!configured?'mock':'integration'
 res.json({success:true,provider:effectiveMode==='mock'?'MOCK_ONEDRIVE':env.STORAGE_MODE,configured,effectiveMode,mode:effectiveMode})
})
router.get('/folders',requirePermission('documents.read'),(_req,res)=>res.json({success:true,data:[{id:'demo-folder',name:'HSE/Demo',demo:true}]}))
router.get('/files',requirePermission('documents.read'),(req,res)=>{
 const folder=String(req.query.folder??'HSE/Demo')
 res.json({success:true,data:[...mockFiles.values()].filter(file=>!req.query.folder||file.folder===folder)})
})
router.post('/folders',requirePermission('documents.upload'),requireCsrf,validateFolder,(_req,res)=>res.status(201).json({success:true,data:{id:'demo-folder-'+Date.now(),name:_req.body.name,demo:true}}))

function validateFolder(req:any,res:any,next:any){
 const parsed=z.object({name:z.string().trim().min(1).max(200)}).safeParse(req.body)
 if(!parsed.success)throw new AppError(400,'Invalid folder name','VALIDATION_ERROR'); req.body=parsed.data; next()
}

router.post('/files',requirePermission('documents.upload'),requireCsrf,async(req,res)=>{
 const parsed=z.object({name:z.string().trim().min(1).max(255),contentType:z.string().max(100),content:z.string().optional(),folder:z.string().default('HSE/Demo')}).safeParse(req.body)
 if(!parsed.success)throw new AppError(400,'Invalid file metadata','VALIDATION_ERROR')
 const allowed=['application/pdf','text/plain','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
 if(!allowed.includes(parsed.data.contentType))throw new AppError(415,'File type is not allowed','FILE_TYPE_REJECTED')
 const size=parsed.data.content?Buffer.byteLength(parsed.data.content,'base64'):0
 if(size>10*1024*1024)throw new AppError(413,'File exceeds the 10 MB limit','FILE_TOO_LARGE')
 const id='demo-'+randomUUID(); const file={id,name:parsed.data.name,size,contentType:parsed.data.contentType,folder:parsed.data.folder}; mockFiles.set(id,file)
 res.status(201).json({success:true,data:file,demo:true})
})

router.get('/files/:id/download',requirePermission('documents.read'),(req,res)=>{
 const file=mockFiles.get(String(req.params.id)); if(!file)throw new AppError(404,'Demo file not found','NOT_FOUND')
 res.setHeader('Content-Type',file.contentType); res.setHeader('Content-Disposition',`attachment; filename="${file.name}"`); res.send(Buffer.from('DEMO DOCUMENT\nNo real employee or HSE records.'))
})
router.delete('/files/:id',requirePermission('documents.delete'),requireCsrf,(req,res)=>{if(!mockFiles.delete(String(req.params.id)))throw new AppError(404,'Demo file not found','NOT_FOUND');res.json({success:true})})

export default router
