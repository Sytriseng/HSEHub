import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, api } from '../services/api'
import { AuthContext, type AuthPrincipal } from './AuthContext'

function isAuthPrincipal(value: unknown): value is AuthPrincipal {
  if (typeof value !== 'object' || value === null) return false
  const principal = value as Record<string, unknown>
  return typeof principal.id === 'string'
    && typeof principal.email === 'string'
    && typeof principal.displayName === 'string'
    && typeof principal.status === 'string'
    && Array.isArray(principal.permissions)
    && principal.permissions.every((permission) => typeof permission === 'string')
    && (principal.roleId === null || typeof principal.roleId === 'string')
    && (principal.roleName === null || typeof principal.roleName === 'string')
    && (principal.departmentId === null || typeof principal.departmentId === 'string')
    && (principal.siteId === null || typeof principal.siteId === 'string')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthPrincipal | null>(null)
  const [status, setStatus] = useState<'loading' | 'authenticated' | 'unauthenticated' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  const loadSession = useCallback(async (showLoading: boolean) => {
    if (showLoading) {
      setStatus('loading')
      setError(null)
    }
    try {
      const response = await api<unknown>('/auth/me')
      if (typeof response !== 'object' || response === null || !('user' in response) || !isAuthPrincipal(response.user)) {
        throw new Error('The API returned an invalid session profile.')
      }
      setUser(response.user)
      setStatus('authenticated')
      setError(null)
      return response.user
    } catch (caught) {
      setUser(null)
      if (caught instanceof ApiError && caught.status === 401) {
        setStatus('unauthenticated')
        setError(null)
        return null
      }
      setError(caught instanceof Error ? caught.message : 'Unable to verify the current session.')
      setStatus('error')
      return null
    }
  }, [])

  const refresh = useCallback(() => loadSession(true), [loadSession])

  useEffect(() => {
    void Promise.resolve().then(() => loadSession(false))
  }, [loadSession])

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
    setError(null)
    setStatus('unauthenticated')
  }, [])

  const hasPermission = useCallback((permission: string) => (
    user?.permissions.includes('*') === true || user?.permissions.includes(permission) === true
  ), [user])

  const value = useMemo(() => ({
    user,
    status,
    error,
    refresh,
    signOut,
    hasPermission,
  }), [user, status, error, refresh, signOut, hasPermission])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
