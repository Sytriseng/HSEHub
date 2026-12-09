import { readFileSync } from 'node:fs'
import type { Pool } from 'pg'
import { describe, expect, it, vi } from 'vitest'
import {
  assertRuntimeRolePrivileges,
  runtimeTablePrivileges,
} from '../database/runtime-role-check.js'

const validRole = {
  current_user: 'hsehub_runtime',
  session_user: 'hsehub_runtime',
  rolsuper: false,
  rolcreatedb: false,
  rolcreaterole: false,
  rolreplication: false,
  rolbypassrls: false,
  rolinherit: true,
  rolcanlogin: true,
  role_group_login_disabled: true,
  role_group_restricted: true,
  owner_role_restricted: true,
  database_create: false,
  public_create: false,
  owner_member: false,
  owner_set: false,
  runtime_group_member: true,
  runtime_group_usable: true,
  metadata_schema_usage: false,
  metadata_table_exists: true,
  metadata_select: false,
  metadata_insert: false,
  metadata_update: false,
  metadata_delete: false,
}

function createRoleCheckClient(options: {
  role?: Partial<typeof validRole>
  extraTablePrivilege?: boolean
  incorrectGrant?: boolean
} = {}) {
  const query = vi.fn(async (queryText: string, values?: unknown[]) => {
    if (queryText.includes('FROM pg_roles AS runtime_role')) {
      return { rows: [{ ...validRole, ...options.role }], rowCount: 1 }
    }
    if (queryText.includes('FROM pg_roles AS member_role')) return { rows: [], rowCount: 0 }
    if (queryText.includes("current_setting('server_version_num')")) {
      return { rows: [{ server_version_num: '170000' }], rowCount: 1 }
    }
    if (queryText.includes('jsonb_to_recordset')) {
      const expected = JSON.parse(String(values?.[0])) as Array<{ table_name: string; allowed: string[] }>
      const privileges = values?.[1] as string[]
      const rows = expected.flatMap(({ table_name, allowed }) => privileges.map((privilege_name) => ({
        table_name,
        privilege_name,
        table_exists: true,
        granted: allowed.includes(privilege_name)
          || Boolean(options.incorrectGrant && table_name === 'hse_users' && privilege_name === 'DELETE'),
        expected: allowed.includes(privilege_name),
      })))
      return { rows, rowCount: rows.length }
    }
    if (queryText.includes('namespace.nspname = \'public\'') && queryText.includes('NOT (relation.relname')) {
      return options.extraTablePrivilege
        ? { rows: [{ relation_name: 'hse_departments', privilege_name: 'SELECT' }], rowCount: 1 }
        : { rows: [], rowCount: 0 }
    }
    return { rows: [], rowCount: 0 }
  })

  return { query }
}

function asPool(client: ReturnType<typeof createRoleCheckClient>): Pick<Pool, 'query'> {
  return client as unknown as Pick<Pool, 'query'>
}

describe('runtime database role verification', () => {
  it('accepts only the expected runtime role, database restrictions, and table grants', async () => {
    const client = createRoleCheckClient()

    await expect(assertRuntimeRolePrivileges(asPool(client))).resolves.toBeUndefined()
    expect(client.query.mock.calls.every(([statement]) => /^(SELECT|WITH)/.test(statement.trim()))).toBe(true)
  })

  it('rejects metadata access and persistent DDL privileges', async () => {
    const metadataClient = createRoleCheckClient({ role: { metadata_schema_usage: true } })
    await expect(assertRuntimeRolePrivileges(asPool(metadataClient))).rejects.toThrow('migration metadata')

    const ddlClient = createRoleCheckClient({ role: { public_create: true } })
    await expect(assertRuntimeRolePrivileges(asPool(ddlClient))).rejects.toThrow('persistent database or public-schema objects')
  })

  it('rejects extra grants and grants on tables outside the query allowlist', async () => {
    const incorrectGrantClient = createRoleCheckClient({ incorrectGrant: true })
    await expect(assertRuntimeRolePrivileges(asPool(incorrectGrantClient))).rejects.toThrow('table grants differ')

    const extraTableClient = createRoleCheckClient({ extraTablePrivilege: true })
    await expect(assertRuntimeRolePrivileges(asPool(extraTableClient))).rejects.toThrow('outside the query allowlist')
  })

  it('keeps the reviewed SQL grants aligned with the runtime query allowlist', () => {
    const grantSql = readFileSync(new URL('../../database/grant_runtime_privileges.sql', import.meta.url), 'utf8')

    for (const tableName of Object.keys(runtimeTablePrivileges)) {
      expect(grantSql).toContain(`public.${tableName}`)
    }
    expect(grantSql).not.toMatch(/GRANT\s+ALL\b|ON\s+ALL\s+TABLES/i)
  })
})
