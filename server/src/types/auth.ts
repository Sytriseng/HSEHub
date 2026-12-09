export type AccountStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export interface AuthPrincipal {
  id: string
  email: string
  displayName: string
  status: AccountStatus
  roleId: string | null
  roleName: string | null
  permissions: string[]
  departmentId: string | null
  siteId: string | null
}
