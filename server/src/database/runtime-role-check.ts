import type { Pool } from 'pg'

export const runtimeTablePrivileges = {
  hse_incidents: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_inspections: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_hirarc: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_corrective_actions: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_chemicals: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_scheduled_waste: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_training: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_fire_safety: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_ptw: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_ppe: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_audits: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_monthly_statistics: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_plan_entries: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_statutory_certificates: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_fire_extinguisher_assets: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_fire_extinguisher_inspections: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_machinery_certificates: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  hse_legal_obligations: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
  audit_events: ['SELECT', 'INSERT'],
  login_attempts: ['SELECT', 'INSERT'],
  hse_users: ['SELECT', 'INSERT', 'UPDATE'],
  auth_sessions: ['SELECT', 'INSERT', 'UPDATE'],
  auth_tokens: ['SELECT', 'INSERT', 'UPDATE'],
  microsoft_oauth_states: ['SELECT', 'INSERT', 'UPDATE'],
  microsoft_connections: ['SELECT', 'INSERT', 'UPDATE'],
  hse_notification_preferences: ['SELECT', 'INSERT', 'UPDATE'],
  hse_roles: ['SELECT'],
  hse_notifications: ['SELECT', 'UPDATE'],
} as const satisfies Record<string, readonly string[]>

const tableNames = Object.keys(runtimeTablePrivileges)
const standardTablePrivileges = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']
const sequencePrivileges = ['USAGE', 'SELECT', 'UPDATE']

export class RuntimeRoleCheckError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RuntimeRoleCheckError'
  }
}

type RuntimeRoleRow = {
  current_user: string
  session_user: string
  rolsuper: boolean
  rolcreatedb: boolean
  rolcreaterole: boolean
  rolreplication: boolean
  rolbypassrls: boolean
  rolinherit: boolean
  rolcanlogin: boolean
  role_group_login_disabled: boolean
  role_group_restricted: boolean
  owner_role_restricted: boolean
  database_create: boolean
  public_create: boolean
  owner_member: boolean
  owner_set: boolean
  runtime_group_member: boolean
  runtime_group_usable: boolean
  metadata_schema_usage: boolean
  metadata_table_exists: boolean
  metadata_select: boolean
  metadata_insert: boolean
  metadata_update: boolean
  metadata_delete: boolean
}

type TablePrivilegeRow = {
  table_name: string
  privilege_name: string
  table_exists: boolean
  granted: boolean
  expected: boolean
}

function assertRoleSummary(row: RuntimeRoleRow | undefined): void {
  if (!row) throw new RuntimeRoleCheckError('Runtime role check failed: connected database role was not found')
  const violations: string[] = []

  if (row.current_user !== 'hsehub_runtime' || row.session_user !== 'hsehub_runtime') {
    violations.push('connection is not authenticated as hsehub_runtime')
  }
  if (row.rolsuper || row.rolcreatedb || row.rolcreaterole || row.rolreplication || row.rolbypassrls) {
    violations.push('runtime role has elevated role attributes')
  }
  if (!row.rolcanlogin || !row.rolinherit || !row.runtime_group_member || !row.runtime_group_usable
    || !row.role_group_login_disabled || !row.role_group_restricted) {
    violations.push('runtime role does not inherit only its NOLOGIN privilege group')
  }
  if (!row.owner_role_restricted || row.owner_member || row.owner_set) {
    violations.push('runtime role can assume or use the schema-owner role')
  }
  if (row.database_create || row.public_create) {
    violations.push('runtime role can create persistent database or public-schema objects')
  }
  if (row.metadata_schema_usage || !row.metadata_table_exists
    || row.metadata_select || row.metadata_insert || row.metadata_update || row.metadata_delete) {
    violations.push('runtime role can access migration metadata or the migration ledger is missing')
  }

  if (violations.length) throw new RuntimeRoleCheckError(`Runtime role check failed: ${violations.join('; ')}`)
}

export async function assertRuntimeRolePrivileges(client: Pick<Pool, 'query'>): Promise<void> {
  const roleResult = await client.query(`
    WITH metadata AS (
      SELECT relation.oid AS relation_oid, namespace.oid AS schema_oid
      FROM pg_class AS relation
      JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'hsehub_meta'
        AND relation.relname = 'schema_migrations'
        AND relation.relkind = 'r'
    )
    SELECT current_user,
      session_user,
      role.rolsuper,
      role.rolcreatedb,
      role.rolcreaterole,
      role.rolreplication,
      role.rolbypassrls,
      role.rolinherit,
      role.rolcanlogin,
      (SELECT NOT rolcanlogin FROM pg_roles WHERE rolname = 'hsehub_runtime_privs') AS role_group_login_disabled,
      (SELECT NOT (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
        FROM pg_roles WHERE rolname = 'hsehub_runtime_privs') AS role_group_restricted,
      (SELECT NOT (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
        FROM pg_roles WHERE rolname = 'hsehub_schema_owner') AS owner_role_restricted,
      has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
      has_schema_privilege(current_user, 'public', 'CREATE') AS public_create,
      pg_has_role(current_user, 'hsehub_schema_owner', 'MEMBER') AS owner_member,
      pg_has_role(current_user, 'hsehub_schema_owner', 'SET') AS owner_set,
      pg_has_role(current_user, 'hsehub_runtime_privs', 'MEMBER') AS runtime_group_member,
      pg_has_role(current_user, 'hsehub_runtime_privs', 'USAGE') AS runtime_group_usable,
      COALESCE((SELECT has_schema_privilege(current_user, metadata.schema_oid, 'USAGE') FROM metadata), false)
        AS metadata_schema_usage,
      EXISTS (SELECT 1 FROM metadata) AS metadata_table_exists,
      COALESCE((SELECT has_table_privilege(current_user, metadata.relation_oid, 'SELECT') FROM metadata), false)
        AS metadata_select,
      COALESCE((SELECT has_table_privilege(current_user, metadata.relation_oid, 'INSERT') FROM metadata), false)
        AS metadata_insert,
      COALESCE((SELECT has_table_privilege(current_user, metadata.relation_oid, 'UPDATE') FROM metadata), false)
        AS metadata_update,
      COALESCE((SELECT has_table_privilege(current_user, metadata.relation_oid, 'DELETE') FROM metadata), false)
        AS metadata_delete
    FROM pg_roles AS runtime_role
    WHERE runtime_role.rolname = current_user
  `)
  const role = roleResult.rows[0] as RuntimeRoleRow | undefined
  assertRoleSummary(role)

  const unexpectedMemberships = await client.query(`
    SELECT member_role.rolname
    FROM pg_roles AS member_role
    WHERE member_role.rolname <> current_user
      AND member_role.rolname <> 'hsehub_runtime_privs'
      AND pg_has_role(current_user, member_role.oid, 'MEMBER')
  `)
  if (unexpectedMemberships.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login has unapproved role memberships')
  }

  const tablePrivileges = [...standardTablePrivileges]
  const versionResult = await client.query<{ server_version_num: string }>(
    "SELECT current_setting('server_version_num') AS server_version_num",
  )
  if (Number(versionResult.rows[0]?.server_version_num) >= 170000) tablePrivileges.push('MAINTAIN')

  const expectedPrivileges = Object.entries(runtimeTablePrivileges).map(([table_name, allowed]) => ({
    table_name,
    allowed,
  }))
  const tablePrivilegeResult = await client.query(`
    WITH expected AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS entry(table_name text, allowed text[])
    ),
    privileges AS (
      SELECT unnest($2::text[]) AS privilege_name
    )
    SELECT expected.table_name,
      privileges.privilege_name,
      to_regclass(format('public.%I', expected.table_name)) IS NOT NULL AS table_exists,
      CASE WHEN to_regclass(format('public.%I', expected.table_name)) IS NULL THEN false
        ELSE has_table_privilege(
          current_user,
          to_regclass(format('public.%I', expected.table_name)),
          privileges.privilege_name
        )
      END AS granted,
      privileges.privilege_name = ANY(expected.allowed) AS expected
    FROM expected CROSS JOIN privileges
    ORDER BY expected.table_name, privileges.privilege_name
  `, [JSON.stringify(expectedPrivileges), tablePrivileges])

  const tableViolations = (tablePrivilegeResult.rows as TablePrivilegeRow[])
    .filter((row) => !row.table_exists || row.granted !== row.expected)
  if (tableViolations.length) {
    const details = tableViolations
      .map((row) => `${row.table_name}.${row.privilege_name}=${row.granted ? 'granted' : 'missing'} (expected ${row.expected ? 'granted' : 'denied'})`)
      .join(', ')
    throw new RuntimeRoleCheckError(`Runtime role check failed: table grants differ from the query allowlist (${details})`)
  }

  const extraTablePrivileges = await client.query(`
    SELECT relation.relname AS relation_name, privileges.privilege_name
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    CROSS JOIN unnest($2::text[]) AS privileges(privilege_name)
    WHERE namespace.nspname = 'public'
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND NOT (relation.relname = ANY($1::text[]))
      AND has_table_privilege(current_user, relation.oid, privileges.privilege_name)
  `, [tableNames, tablePrivileges])
  if (extraTablePrivileges.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login has grants on tables outside the query allowlist')
  }

  const extraSequencePrivileges = await client.query(`
    SELECT relation.relname AS relation_name, privileges.privilege_name
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    CROSS JOIN unnest($2::text[]) AS privileges(privilege_name)
    WHERE namespace.nspname = 'public'
      AND relation.relkind = 'S'
      AND has_sequence_privilege(current_user, relation.oid, privileges.privilege_name)
  `, [sequencePrivileges])
  if (extraSequencePrivileges.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login has unapproved sequence privileges')
  }

  const creatableSchemas = await client.query(`
    SELECT namespace.nspname
    FROM pg_namespace AS namespace
    WHERE namespace.nspname <> 'information_schema'
      AND namespace.nspname NOT LIKE 'pg_%'
      AND has_schema_privilege(current_user, namespace.oid, 'CREATE')
  `)
  if (creatableSchemas.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login can create objects in a persistent schema')
  }

  const ownedSchemas = await client.query(`
    SELECT namespace.nspname
    FROM pg_namespace AS namespace
    WHERE namespace.nspname <> 'information_schema'
      AND namespace.nspname NOT LIKE 'pg_%'
      AND namespace.nspowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
  `)
  if (ownedSchemas.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login owns a persistent schema')
  }

  const ownedRelations = await client.query(`
    SELECT namespace.nspname, relation.relname
    FROM pg_class AS relation
    JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname IN ('public', 'hsehub_meta')
      AND relation.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
  `)
  if (ownedRelations.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login owns application or migration relations')
  }

  const ownedDatabase = await client.query(`
    SELECT datname
    FROM pg_database
    WHERE datname = current_database()
      AND datdba = (SELECT oid FROM pg_roles WHERE rolname = current_user)
  `)
  if (ownedDatabase.rowCount) {
    throw new RuntimeRoleCheckError('Runtime role check failed: runtime login owns the connected database')
  }
}
