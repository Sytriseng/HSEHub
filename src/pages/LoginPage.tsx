import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'

function LoginPage() {
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const navigate=useNavigate()

  async function submit(event:FormEvent){
    event.preventDefault()
    setLoading(true); setError('')
    try { await api<{success:boolean}>('/auth/login',{method:'POST',body:JSON.stringify({email,password})}); navigate('/') } catch (caught) { setError(caught instanceof Error?caught.message:'Login failed') } finally { setLoading(false) }
  }

  return <main className="module-page" style={{maxWidth:520,margin:'10vh auto'}}>
    <section className="panel module-main-card">
      <div className="module-main-content">
        <h1>Sign in to HSEHUB</h1>
        <p>Use an approved account. Phase 2 sessions are HttpOnly and protected by CSRF validation.</p>
        <form onSubmit={submit} style={{display:'grid',gap:12}}>
          <label>Email<input className="search-input" type="email" value={email} onChange={(event)=>setEmail(event.target.value)} required autoComplete="email" /></label>
          <label>Password<input className="search-input" type="password" value={password} onChange={(event)=>setPassword(event.target.value)} required autoComplete="current-password" /></label>
          {error&&<p style={{color:'#b42318'}}>{error}</p>}
          <button className="button button-primary" disabled={loading}>{loading?'Signing in…':'Sign in'}</button>
        </form>
      </div>
    </section>
  </main>
}
export default LoginPage
