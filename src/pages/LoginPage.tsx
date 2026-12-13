import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { status, refresh } = useAuth()
  const destination = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/'

  if (status === 'authenticated') return <Navigate to={destination} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api<{ success: boolean }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      const user = await refresh()
      if (!user) {
        setError('Your sign-in was accepted, but HSEHUB could not load your account. Please try again.')
        return
      }
      navigate(destination, { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to sign in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand" aria-label="HSEHUB">
          <span className="brand-mark"><span>H</span></span>
          <span className="brand-copy"><strong>HSE<span>HUB</span></strong><small>SAFETY MANAGEMENT</small></span>
        </div>
        <div className="login-brand-copy">
          <span className="login-kicker">HEALTH · SAFETY · ENVIRONMENT</span>
          <h1>Make safer work visible.</h1>
          <p>One secure workspace for the people, processes and records that protect your organization.</p>
        </div>
        <div className="login-brand-footer"><ShieldCheck size={16} /> Access is protected by your assigned HSEHUB role.</div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-container">
          <div className="login-form-heading">
            <span className="login-mobile-mark"><LockKeyhole size={19} /></span>
            <span className="page-eyebrow">WELCOME BACK</span>
            <h2>Sign in to HSEHUB</h2>
            <p>Use your approved organization account to continue.</p>
          </div>
          <form className="login-form" onSubmit={(event) => void submit(event)}>
            <div className="form-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                autoFocus
              />
            </div>
            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <span className="password-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </div>
            {error && <p className="inline-error login-error" role="alert">{error}</p>}
            <button type="submit" className="button button-primary login-submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in securely'}
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>
          <div className="login-security-note">
            <LockKeyhole size={15} />
            <span>Sessions use secure HttpOnly cookies and role-based access controls.</span>
          </div>
          <p className="login-help">Need access? Contact your HSEHUB administrator.</p>
        </div>
        <footer className="login-footer">HSEHUB · Integrated HSE management</footer>
      </section>
    </main>
  )
}

export default LoginPage
