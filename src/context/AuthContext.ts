import { createContext } from 'react'

export type AuthPrincipal = {
  id: string
  email: string
  displayName: string
  status: string
  roleId: string | null
  roleName: string | null
  permissions: string[]
  departmentId: string | null
  siteId: string | null
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error'

export type AuthContextValue = {
  user: AuthPrincipal | null
  status: AuthStatus
  error: string | null
  refresh: () => Promise<AuthPrincipal | null>
  signOut: () => Promise<void>
  hasPermission: (permission: string) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)
