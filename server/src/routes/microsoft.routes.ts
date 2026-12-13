import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { pool } from '../database/pool.js'
import { env } from '../config/env.js'
import { randomToken, sha256, encryptSecret, decryptSecret } from '../auth/crypto.js'
import { requireAuth, requireCsrf, SESSION_COOKIE, CSRF_COOKIE } from '../middleware/auth.js'
import { AppError } from '../middleware/error.js'

const router=Router()

async function createSession(userId:string,reqIp:string|undefined,userAgent:string|undefined){
 const sessionId=randomToken(32); const csrfToken=randomToken(32)
 await pool.query(`INSERT INTO auth_sessions(id,user_id,csrf_token_hash,expires_at,ip_address,user_agent)
  VALUES($1,$2,$3,now()+interval '12 hours',$4,$5)`,[sessionId,userId,sha256(csrfToken),reqIp,userAgent])
 return {sessionId,csrfToken}
}

export async function resolveMicrosoftUser(profile:{id:string;displayName?:string;mail?:string;userPrincipalName?:string},state:{user_id?:string},email:string):Promise<string>{
 const tenantId=env.MICROSOFT_TENANT_ID||null
 if(state.user_id){
  const target=await pool.query('SELECT id FROM hse_users WHERE id=$1',[state.user_id])
  if(!target.rows[0]) throw new AppError(404,'User to link was not found','NOT_FOUND')
  const assigned=await pool.query('SELECT id FROM hse_users WHERE microsoft_oid=$1 AND id<>$2',[profile.id,state.user_id])
  if(assigned.rows[0]) throw new AppError(409,'Microsoft identity is already linked to another account','MICROSOFT_IDENTITY_CONFLICT')
  return state.user_id
 }
 const existing=await pool.query('SELECT id,status FROM hse_users WHERE microsoft_oid=$1 AND microsoft_tenant_id=$2',[profile.id,tenantId])
 if(existing.rows[0]) return existing.rows[0].id
 const emailOwned=await pool.query('SELECT id FROM hse_users WHERE lower(email)=lower($1)',[email])
 if(emailOwned.rows[0]) throw new AppError(409,'Use account linking to associate this Microsoft identity','MICROSOFT_LINK_REQUIRED')
 const created=await pool.query(`INSERT INTO hse_users(email,display_name,status,email_verified,microsoft_oid,microsoft_tenant_id)
  VALUES($1,$2,'PENDING',true,$3,$4) RETURNING id`,
  [email,profile.displayName||email,profile.id,tenantId])
 return created.rows[0].id
}

function microsoftConfigured(){return Boolean(env.MICROSOFT_TENANT_ID&&env.MICROSOFT_CLIENT_ID&&env.MICROSOFT_CLIENT_SECRET&&env.MICROSOFT_REDIRECT_URI)}

router.get('/status',(_req,res)=>res.json({success:true,configured:microsoftConfigured(),mode:microsoftConfigured()?'microsoft':'mock',dataAdapter:env.DATA_ADAPTER,storageMode:env.STORAGE_MODE}))

router.post('/authorize',async(req,res)=>{
 if(!microsoftConfigured()) throw new AppError(503,'Microsoft OAuth is not configured','MICROSOFT_NOT_CONFIGURED')
 const state=randomToken(32)
 const codeVerifier=randomToken(64)
 const codeChallenge=crypto.createHash('sha256').update(codeVerifier).digest('base64url')
 const verifier=encryptSecret(codeVerifier)
 await pool.query(`INSERT INTO microsoft_oauth_states(state_hash,code_verifier_hash,code_verifier_ciphertext,code_verifier_iv,code_verifier_auth_tag,redirect_uri,nonce,expires_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,now()+interval '10 minutes')`,[sha256(state),sha256(codeVerifier),verifier.ciphertext,verifier.iv,verifier.authTag,env.MICROSOFT_REDIRECT_URI,randomToken(16)])
 const tenant=env.MICROSOFT_TENANT_ID??'common'
 const params=new URLSearchParams({client_id:env.MICROSOFT_CLIENT_ID!,response_type:'code',redirect_uri:env.MICROSOFT_REDIRECT_URI!,response_mode:'query',scope:(env.MICROSOFT_SCOPES||'openid profile email offline_access').replace(/,/g,' ').trim(),state,code_challenge:codeChallenge,code_challenge_method:'S256',prompt:'select_account'})
 res.json({success:true,url:`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`})
})

router.post('/link/authorize',requireAuth,requireCsrf,(req,res,next)=>{
 void (async()=>{await authorizeWithUser(req,res,req.auth?.id)})().catch(next)
})

async function authorizeWithUser(req:any,res:any,userId:string|undefined){
 if(!microsoftConfigured()) throw new AppError(503,'Microsoft OAuth is not configured','MICROSOFT_NOT_CONFIGURED')
 const state=randomToken(32); const codeVerifier=randomToken(64)
 const codeChallenge=crypto.createHash('sha256').update(codeVerifier).digest('base64url')
 const verifier=encryptSecret(codeVerifier)
 await pool.query(`INSERT INTO microsoft_oauth_states(state_hash,code_verifier_hash,code_verifier_ciphertext,code_verifier_iv,code_verifier_auth_tag,redirect_uri,nonce,user_id,expires_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '10 minutes')`,[sha256(state),sha256(codeVerifier),verifier.ciphertext,verifier.iv,verifier.authTag,env.MICROSOFT_REDIRECT_URI,randomToken(16),userId??null])
 const tenant=env.MICROSOFT_TENANT_ID??'common'
 const params=new URLSearchParams({client_id:env.MICROSOFT_CLIENT_ID!,response_type:'code',redirect_uri:env.MICROSOFT_REDIRECT_URI!,response_mode:'query',scope:(env.MICROSOFT_SCOPES||'openid profile email offline_access').replace(/,/g,' ').trim(),state,code_challenge:codeChallenge,code_challenge_method:'S256',prompt:'select_account'})
 res.json({success:true,url:`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`})
}

router.get('/callback',async(req,res,next)=>{
 try{
  const query=z.object({code:z.string().min(1),state:z.string().min(20)}).parse(req.query)
  const stateRow=await pool.query(`SELECT * FROM microsoft_oauth_states WHERE state_hash=$1 AND consumed_at IS NULL AND expires_at>now()`,[sha256(query.state)])
  if(!stateRow.rows[0]) throw new AppError(400,'Microsoft OAuth state is invalid or expired','OAUTH_STATE_INVALID')
  const state=stateRow.rows[0]
  if(!state.code_verifier_ciphertext||!state.code_verifier_iv||!state.code_verifier_auth_tag) throw new AppError(400,'Microsoft PKCE verifier is unavailable','OAUTH_PKCE_INVALID')
  const codeVerifier=decryptSecret(state.code_verifier_ciphertext,state.code_verifier_iv,state.code_verifier_auth_tag)
  if(sha256(codeVerifier)!==state.code_verifier_hash) throw new AppError(400,'Microsoft PKCE verifier is invalid','OAUTH_PKCE_INVALID')

  const tokenParams=new URLSearchParams({client_id:env.MICROSOFT_CLIENT_ID!,grant_type:'authorization_code',code:query.code,redirect_uri:env.MICROSOFT_REDIRECT_URI!,code_verifier:codeVerifier,client_secret:env.MICROSOFT_CLIENT_SECRET!})
  const tenant=env.MICROSOFT_TENANT_ID??'common'
  const tokenResponse=await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:tokenParams})
  if(!tokenResponse.ok) throw new AppError(502,'Microsoft token exchange failed','MICROSOFT_TOKEN_ERROR')
  const tokens=await tokenResponse.json() as {access_token:string;refresh_token?:string;expires_in?:number}
  const profileResponse=await fetch('https://graph.microsoft.com/v1.0/me',{headers:{Authorization:`Bearer ${tokens.access_token}`}})
  if(!profileResponse.ok) throw new AppError(502,'Microsoft profile request failed','MICROSOFT_PROFILE_ERROR')
  const profile=await profileResponse.json() as {id:string;mail?:string;userPrincipalName?:string;displayName?:string}
  const email=(profile.mail||profile.userPrincipalName||'').trim().toLowerCase()
  if(!email) throw new AppError(400,'Microsoft account has no usable email','MICROSOFT_EMAIL_MISSING')

  const userId=await resolveMicrosoftUser(profile,state,email)
  await pool.query(`UPDATE hse_users SET microsoft_oid=$1,microsoft_tenant_id=$2,updated_at=now() WHERE id=$3`,[profile.id,env.MICROSOFT_TENANT_ID||null,userId])
  const access=encryptSecret(tokens.access_token);const refresh=tokens.refresh_token?encryptSecret(tokens.refresh_token):null
  await pool.query(`INSERT INTO microsoft_connections(user_id,microsoft_oid,tenant_id,access_token_ciphertext,refresh_token_ciphertext,token_iv,token_auth_tag,expires_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,now()+($8*interval '1 second'))
   ON CONFLICT(user_id) DO UPDATE SET microsoft_oid=EXCLUDED.microsoft_oid,tenant_id=EXCLUDED.tenant_id,access_token_ciphertext=EXCLUDED.access_token_ciphertext,refresh_token_ciphertext=COALESCE(EXCLUDED.refresh_token_ciphertext,microsoft_connections.refresh_token_ciphertext),token_iv=EXCLUDED.token_iv,token_auth_tag=EXCLUDED.token_auth_tag,expires_at=EXCLUDED.expires_at,updated_at=now()`,
   [userId,profile.id,env.MICROSOFT_TENANT_ID||null,access.ciphertext,refresh?.ciphertext??null,access.iv,access.authTag,tokens.expires_in??3600])
  await pool.query(`UPDATE microsoft_oauth_states SET consumed_at=now() WHERE state_hash=$1`,[sha256(query.state)])

  const status=await pool.query('SELECT status FROM hse_users WHERE id=$1',[userId])
  if(status.rows[0]?.status!=='APPROVED') throw new AppError(403,'Microsoft account is not approved for access','ACCOUNT_NOT_APPROVED')
  const session=await createSession(userId,req.ip,req.get('user-agent'))
  res.cookie(SESSION_COOKIE,session.sessionId,{httpOnly:true,secure:env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:12*60*60*1000})
  res.cookie(CSRF_COOKIE,session.csrfToken,{httpOnly:false,secure:env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:12*60*60*1000})
  res.redirect(env.clientOrigins[0]||'/')
 }catch(error){next(error)}
})

export default router
