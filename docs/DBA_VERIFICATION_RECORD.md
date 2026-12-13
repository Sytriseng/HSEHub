# HSEHUB DBA Verification Record

Use this record to document authorized DBA verification before configuring the
HSEHUB runtime database connection. Complete it only from confirmed DBA
information. Do not enter passwords, tokens, connection strings, or other
credentials. This record does not itself authorize role changes, migrations,
backups, or database access.

## Status values

- `NOT VERIFIED`
- `PASS`
- `FAIL`
- `NEEDS ACTION`
- `APPROVED`

All checks begin as `NOT VERIFIED`. Change a status only after the DBA has
provided confirmation for the intended project and environment.

## 1. Supabase project and environment

| Field | DBA confirmation |
| --- | --- |
| Project name or non-secret identifier | Not recorded |
| Environment (development / staging / production) | Not recorded |
| Region | Not recorded |
| Project and environment identification status | **NOT VERIFIED** |

## 2. Runtime role verification

| Check | Status | DBA notes |
| --- | --- | --- |
| `hsehub_runtime` exists in the identified project | **NOT VERIFIED** | |
| `hsehub_runtime` is a login role | **NOT VERIFIED** | |
| Runtime role is the intended Express database principal | **NOT VERIFIED** | |

## 3. Runtime privilege group verification

| Check | Status | DBA notes |
| --- | --- | --- |
| `hsehub_runtime_privs` exists | **NOT VERIFIED** | |
| `hsehub_runtime_privs` is `NOLOGIN` | **NOT VERIFIED** | |
| Privilege group has no elevated role attributes | **NOT VERIFIED** | |

## 4. Role membership and role attributes

| Check | Status | DBA notes |
| --- | --- | --- |
| `hsehub_runtime` inherits membership in `hsehub_runtime_privs` | **NOT VERIFIED** | |
| Runtime membership does not permit `SET ROLE` to the privilege group | **NOT VERIFIED** | |
| Runtime has no `SUPERUSER`, `CREATEDB`, `CREATEROLE`, `REPLICATION`, or `BYPASSRLS` | **NOT VERIFIED** | |
| Runtime cannot assume or use `hsehub_schema_owner` | **NOT VERIFIED** | |
| `hsehub_schema_owner` is `NOLOGIN` and appropriately restricted | **NOT VERIFIED** | |
| Runtime does not own the database, persistent schemas, or application relations | **NOT VERIFIED** | |

## 5. Runtime grants verification

Compare effective privileges with the reviewed
[`grant_runtime_privileges.sql`](../server/database/grant_runtime_privileges.sql)
and the runtime query allowlist. Future tables must not receive unreviewed
automatic runtime grants.

| Check | Status | DBA notes |
| --- | --- | --- |
| Required database connection and schema usage privileges are present | **NOT VERIFIED** | |
| Expected table privileges match the reviewed allowlist | **NOT VERIFIED** | |
| No unexpected table or sequence privileges are granted | **NOT VERIFIED** | |
| Runtime has no persistent database or schema object creation privileges | **NOT VERIFIED** | |
| Runtime cannot access the migration metadata schema or ledger | **NOT VERIFIED** | |

## 6. `PUBLIC TEMPORARY` privilege review

The project documentation notes that `PUBLIC` currently has database
`TEMPORARY` privilege. Confirm the effective state and whether it is accepted
for this environment. Any change requires separate DBA review and
authorization.

| Check | Status | DBA notes |
| --- | --- | --- |
| Current `PUBLIC TEMPORARY` privilege reviewed | **NOT VERIFIED** | |
| Risk/acceptance or separately approved remediation recorded | **NOT VERIFIED** | |

## 7. Runtime credential availability

Record availability only. Never record the credential, password, token, or
connection string in this document.

| Check | Status | DBA notes |
| --- | --- | --- |
| Approved, separate `hsehub_runtime` credential is available | **NOT VERIFIED** | |
| Secure delivery method has been agreed | **NOT VERIFIED** | |
| Credential is distinct from migration and project-owner credentials | **NOT VERIFIED** | |

## 8. Recommended runtime connection endpoint

Record the endpoint type only, not a connection string or host. Direct, Session
Pooler, and Transaction Pooler may be suitable for runtime depending on the
application host's network and pooling needs. Transaction Pooler is supported
for HSEHUB's current stateless query pattern.

| Field | Status / DBA response |
| --- | --- |
| Recommended type (`Direct`, `Session Pooler`, or `Transaction Pooler`) | **NOT VERIFIED** |
| Network suitability and reason confirmed | **NOT VERIFIED** |
| Runtime endpoint recommendation status | **NOT VERIFIED** |

Migration execution is separate and must use Direct or Session Pooler, not
Transaction Pooler.

## 9. Official CA certificate

| Check | Status | DBA notes |
| --- | --- | --- |
| Official CA certificate for the identified project is available | **NOT VERIFIED** | |
| Dashboard retrieval method/location confirmed | **NOT VERIFIED** | |
| Certificate format and validity requirements confirmed | **NOT VERIFIED** | |
| Runtime will retain TLS certificate verification | **NOT VERIFIED** | |

Do not store certificate contents in this record. HSEHUB expects the CA file
outside the repository and uses `DATABASE_CA_CERT_PATH` with SSL enabled and
certificate verification retained.

## 10. Outstanding blockers and required DBA actions

| Blocker or action | Status | Owner / notes |
| --- | --- | --- |
| Role, membership, or grant issue requiring DBA attention | **NOT VERIFIED** | |
| Credential unavailable or secure delivery pending | **NOT VERIFIED** | |
| Endpoint or CA information pending | **NOT VERIFIED** | |
| Other blocker | **NOT VERIFIED** | |

## 11. Final approval status

| Approval | Status | Approver / date / notes |
| --- | --- | --- |
| DBA verification complete for the identified project and environment | **NOT VERIFIED** | |
| Runtime configuration may proceed | **NOT VERIFIED** | |

Approval here covers runtime configuration preparation only. It does not
authorize migrations, role or privilege changes, backups, restores, or
production operations; those require their own explicit approvals.
