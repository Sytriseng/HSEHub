# HSEHUB Backup and Recovery Readiness

**Status: NO-GO for role provisioning or migrations.** No logical backup has been created or verified, and the Supabase plan, automatic-backup history, and PITR status have not been checked in the project Dashboard. This runbook prepares the first backup and recovery rehearsal; it does not perform either operation.

## Current readiness snapshot

| Item | Status |
| --- | --- |
| Supabase PostgreSQL version | Previously verified as PostgreSQL 17.12; not rechecked during this documentation task |
| Local `pg_dump`, `pg_restore`, `psql` | Not available on PATH |
| Local Supabase CLI | Not available on PATH |
| Supabase plan / automatic backup / PITR | Unknown; verify in the Dashboard |
| Latest successful managed backup | Unknown; verify in the Dashboard |
| HSEHUB logical backup | None created or verified |
| Live database operations in this phase | None |

The database has a previously verified Supabase CA certificate. Keep TLS certificate and hostname verification enabled for every database operation. Never place the certificate, connection URL, password, or a backup inside the repository.

## 1. Supabase managed-backup checklist

Using the organization-approved Supabase account, inspect the intended project in the Dashboard. Record the results in the team's approved operations record, not in this repository if that record contains sensitive project details.

- [ ] Confirm the organization, project, project reference, environment, and current plan.
- [ ] Open **Database → Backups** and confirm whether automatic backups are enabled.
- [ ] Record the latest successful backup's timestamp and timezone, and confirm it is newer than the last relevant database change.
- [ ] Confirm the retention period shown for this project and whether the backup is restorable.
- [ ] Open **Database → Backups → Point in Time** (if present); record whether PITR is enabled and the earliest/latest recovery points shown.
- [ ] Confirm whether the PITR recovery window covers the planned deployment time. Do not infer this from plan name alone.
- [ ] Decide whether a manual off-project logical backup is also required. This runbook recommends one before role provisioning/migration, regardless of managed-backup availability.
- [ ] Confirm who is authorized to approve a restore and who can access the backup location.

Supabase's current published plan guidance says Pro projects have 7 days of daily backups, Team up to 14 days, and Enterprise up to 30 days. Free projects should maintain their own exports. PITR is a paid add-on; enabling PITR replaces daily backups. Plan features, pricing, and retention can change, so the Dashboard for this specific project is authoritative. Check the visible recovery points, not just the PITR toggle. Supabase documents a nominal two-minute worst-case WAL archival interval, but this is not a substitute for checking the project's actual recovery-point range.

Managed database backups do not contain Storage API object bytes, and daily backups do not retain custom-role passwords. A logical database dump also does not preserve Supabase project settings, API keys, Auth configuration, Edge Functions, or other services. HSEHUB does not use Supabase Auth or Supabase Storage; the distinction still matters for any future project-level dependencies.

## 2. Required tools and Windows installation

The current workstation check found Node.js `v24.21.0` and npm `11.19.0`; `pg_dump`, `pg_restore`, `psql`, and `supabase` were unavailable on PATH. The reported database version is PostgreSQL `17.12`.

Install PostgreSQL **17.x command-line client tools** so the client major version matches the server. `pg_dump` cannot dump a server whose major version is newer than the client. A same-major client is the recommended choice for predictable compatibility. You do not need to run a local PostgreSQL server for this procedure.

1. Download the PostgreSQL 17 Windows installer from the [official PostgreSQL Windows downloads page](https://www.postgresql.org/download/windows/) (the Windows installer is provided by EDB).
2. Select the command-line tools (`pg_dump`, `pg_restore`, and `psql`). Do not configure a local server to accept network connections for this task.
3. Add the installed `bin` directory to the current PowerShell session only; do not modify system `PATH`. If the installer offers to change system `PATH`, decline unless separately approved. A typical location is `C:\Program Files\PostgreSQL\17\bin`.
4. Confirm the tools resolve and report major version 17:

   ```powershell
   $pgBin = 'C:\Program Files\PostgreSQL\17\bin'
   if (-not (Test-Path -LiteralPath (Join-Path $pgBin 'pg_dump.exe'))) {
     throw 'Update $pgBin to the installed PostgreSQL 17 tools directory.'
   }
   $env:PATH = "$pgBin;$env:PATH"
   pg_dump --version
   pg_restore --version
   psql --version
   Get-Command pg_dump, pg_restore, psql
   ```

The available WinGet package was identified as `PostgreSQL.PostgreSQL.17` (17.12-3). If Danial chooses to install it, use the interactive command below; do not add `--silent`. Review the installer's component choices and cancel if it cannot be limited to the required client tools. No installation was performed for this runbook.

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --exact --interactive
```

The Supabase CLI is optional for the custom-format `pg_dump` workflow below. If the team needs the Supabase CLI's separate role/schema/data export workflow, install Scoop first using its official instructions, then follow Supabase's documented Windows commands:

```powershell
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase
supabase --version
```

Supabase's documented CLI dump procedure also requires Docker Desktop. Do not install tools automatically as part of this phase.

## 3. Create and verify a custom-format logical backup

### Before starting

1. Confirm the target project and database with the project owner. Use the Supabase Dashboard's **Connect** panel for the direct database host or session-pooler host. Do not use the transaction pooler for a dump. If direct connectivity is unavailable (for example, IPv6 is unavailable), use the session pooler.
2. Use an approved database login with enough read privileges to dump every required schema and object. Do not change roles or grant privileges as a workaround; stop and have an administrator resolve missing backup access.
3. Use the official CA file already stored outside the repository. Set its real local path in `$caPath` below; do not copy it into the repository.
4. Select an approved encrypted backup destination outside the Git worktree. The command example uses `X:\HSEHubBackups` as a placeholder for a verified encrypted drive; prefer organization-managed encrypted storage with restricted access. Ensure sufficient free space and that backups are covered by retention policy.
5. Use a fresh timestamped filename. Never overwrite an existing backup.

### PowerShell backup command

Use a libpq service file outside the repository so the host, database, and login name are not written into command history or passed as command-line arguments. Create `%APPDATA%\postgresql\hsehub-backup.conf` and fill it locally from the approved Supabase **Connect** details; do not add a password:

```ini
[hsehub-backup]
host=<direct-or-session-pooler-host>
port=5432
dbname=<database-name-from-dashboard>
user=<approved-backup-login>
sslmode=verify-full
sslrootcert=C:\Users\YOUR_USER\.hsehub\supabase-ca.pem
```

Use the direct host or Session Pooler, never the Transaction Pooler. Protect the file with the user's Windows account permissions. The PostgreSQL client will still prompt for the password interactively; never add a password or full connection URL to the service file, script, command history, or process arguments.

```powershell
$ErrorActionPreference = 'Stop'

$backupRoot = 'X:\HSEHubBackups'
$caPath = 'C:\Users\YOUR_USER\.hsehub\supabase-ca.pem'
$serviceFile = Join-Path $env:APPDATA 'postgresql\hsehub-backup.conf'
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dumpPath = Join-Path $backupRoot "hsehub-postgres-$timestamp.dump"
$previousPgSslMode = $env:PGSSLMODE
$previousPgSslRootCert = $env:PGSSLROOTCERT
$previousPgServiceFile = $env:PGSERVICEFILE

$clientVersion = & pg_dump --version
if ($LASTEXITCODE -ne 0 -or $clientVersion -notmatch '\b17\.') {
  throw 'PostgreSQL 17 pg_dump is required.'
}

if (-not (Test-Path -LiteralPath $caPath -PathType Leaf)) {
  throw 'The configured CA file is not readable at the selected path.'
}
if (-not (Test-Path -LiteralPath $serviceFile -PathType Leaf)) {
  throw 'The local libpq service file is missing.'
}

$repoRoot = (& git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) {
  throw 'Could not determine the Git repository root.'
}
$repoPrefix = [IO.Path]::GetFullPath($repoRoot).TrimEnd('\') + '\'
$backupFullPath = [IO.Path]::GetFullPath($backupRoot).TrimEnd('\') + '\'
if ($backupFullPath.StartsWith($repoPrefix, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'The backup destination must be outside the Git repository.'
}

New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
if (Test-Path -LiteralPath $dumpPath) {
  throw 'The timestamped backup path already exists; choose a new timestamp.'
}

$env:PGSSLMODE = 'verify-full'
$env:PGSSLROOTCERT = $caPath
$env:PGSERVICEFILE = $serviceFile
try {
  & pg_dump `
    --dbname 'service=hsehub-backup' `
    --format=custom `
    --file $dumpPath `
    --password

  if ($LASTEXITCODE -ne 0) {
    throw 'pg_dump failed. Treat the output file, if any, as unverified.'
  }
} finally {
  if ($null -eq $previousPgSslMode) {
    Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
  } else {
    $env:PGSSLMODE = $previousPgSslMode
  }
  if ($null -eq $previousPgSslRootCert) {
    Remove-Item Env:PGSSLROOTCERT -ErrorAction SilentlyContinue
  } else {
    $env:PGSSLROOTCERT = $previousPgSslRootCert
  }
  if ($null -eq $previousPgServiceFile) {
    Remove-Item Env:PGSERVICEFILE -ErrorAction SilentlyContinue
  } else {
    $env:PGSERVICEFILE = $previousPgServiceFile
  }
}
```

Use the database name shown by Supabase (commonly `postgres`); do not assume it. Do not add schema filters for the first full logical export. The custom archive includes database schemas, definitions, table data, indexes, constraints, extension declarations, and large objects accessible to the backup login. Temporary session tables are not persistent database objects and are not included. `pg_dump` is database-scoped: it does **not** export cluster-wide roles or tablespaces. It records ownership/ACL references by default, but does not create role definitions or preserve passwords. Supabase-managed settings and Storage object bytes are outside this archive.

If `pg_dump` exits unsuccessfully, do not treat or distribute the file as a valid backup. Preserve the failed output for diagnosis and use a new timestamp for any later attempt; do not overwrite or delete prior backup files.

### Verify the archive and record evidence

Run these commands only after `pg_dump` exits successfully. `pg_restore --list` checks that the archive table of contents can be read; it is not a restore test.
Run the verification and copy commands in the same PowerShell session as the backup command so `$dumpPath`, `$backupRoot`, and `$hash` refer to the intended files.

```powershell
$item = Get-Item -LiteralPath $dumpPath
if ($item.Length -le 0) {
  throw 'Backup file is empty.'
}

$hash = (Get-FileHash -LiteralPath $dumpPath -Algorithm SHA256).Hash
$manifestPath = "$dumpPath.sha256"
"$hash  $([IO.Path]::GetFileName($dumpPath))" |
  Set-Content -LiteralPath $manifestPath -Encoding ascii

$tocPath = "$dumpPath.toc.txt"
$toc = & pg_restore --list $dumpPath
if ($LASTEXITCODE -ne 0) {
  throw 'pg_restore could not read the archive TOC; backup is not verified.'
}
$toc | Set-Content -LiteralPath $tocPath -Encoding utf8
if ((Get-Item -LiteralPath $tocPath).Length -le 0) {
  throw 'Archive TOC is empty; backup is not verified.'
}

$expectedHash = ((Get-Content -LiteralPath $manifestPath -Raw).Trim() -split '\s+')[0]
$actualHash = (Get-FileHash -LiteralPath $dumpPath -Algorithm SHA256).Hash
if ($actualHash -ne $expectedHash) {
  throw 'The backup checksum does not match its manifest.'
}

Get-Item -LiteralPath $dumpPath |
  Select-Object Name, Length, LastWriteTimeUtc
```

Keep the dump, checksum, and TOC together in the protected backup location. Record the database/server version, client version, UTC creation time, file size, SHA-256, operator, and command result in the approved operations record. Do not record a connection string or password. Copy the completed backup to a second approved, encrypted location and verify its checksum after copying.

Example copy verification (choose an approved destination outside the repository):

```powershell
$copyRoot = 'D:\ApprovedEncryptedBackups'
New-Item -ItemType Directory -Path $copyRoot -Force | Out-Null
$copyPath = Join-Path $copyRoot ([IO.Path]::GetFileName($dumpPath))
if (Test-Path -LiteralPath $copyPath) {
  throw 'The second-copy path already exists; choose a different backup timestamp.'
}
Copy-Item -LiteralPath $dumpPath -Destination $copyPath
Copy-Item -LiteralPath $manifestPath -Destination "$copyPath.sha256"
Copy-Item -LiteralPath $tocPath -Destination "$copyPath.toc.txt"
$copyHash = (Get-FileHash -LiteralPath $copyPath -Algorithm SHA256).Hash
if ($copyHash -ne $hash) {
  throw 'The second copy checksum does not match the source.'
}
```

**Verification levels:**

1. File exists and has non-zero size: basic output check only.
2. `pg_restore --list` succeeds and a SHA-256 checksum is recorded: archive readability and transfer-integrity evidence, but not proof that a restore will succeed.
3. A restore rehearsal to a separate disposable project completes and expected schema/data checks pass: the first meaningful recovery verification. Do not mark the backup fully verified before this rehearsal.

## 4. Recovery runbook

### Preconditions

- Obtain explicit project-owner approval and use a **new, separate disposable Supabase project**. Never restore over the source project.
- Prefer PostgreSQL 17.x for the target; do not target an older major version without a separately tested compatibility plan.
- Confirm target capacity, region, access controls, TLS CA, approved restore login, extension availability/versions, and the approved cost/retention plan.
- Verify the backup checksum against the saved manifest and inspect its TOC.
- Inventory custom roles and required grants separately. The archive is not a cluster-wide role/password backup; recreate only reviewed application roles and reset login passwords through the approved secret process.
- Inspect the TOC and compare it with a new Supabase project's pre-created schemas and platform-managed objects. Do not blindly replay a whole-project archive into Supabase's managed schemas. If collisions or platform objects are present, stop and use the supported Supabase restore-to-new-project workflow or have a PostgreSQL/Supabase administrator prepare a reviewed restore list.
- Confirm required extensions are available and enabled in the target. An extension declaration in the archive does not package its server binaries or guarantee that Supabase allows it.
- If an extension or function can make external calls or schedule jobs, review it before restore. A restore can recreate executable objects and triggers; restore only a trusted archive.

### Restore rehearsal for reviewed objects

The example below is intentionally non-destructive to existing target objects: it does not use `--clean` or `--create`. Run it only against a newly created disposable project and only after the archive's restore list has been reviewed for Supabase-managed objects and collisions. `$restoreList` must be a DBA-reviewed `pg_restore --list` file containing only the approved objects; it is not the unreviewed full TOC.

```powershell
$restoreList = 'C:\path\outside\repo\hsehub-reviewed-restore-list.txt'
$newProjectCa = 'C:\Users\YOUR_USER\.hsehub\disposable-project-ca.pem'
$previousPgSslMode = $env:PGSSLMODE
$previousPgSslRootCert = $env:PGSSLROOTCERT

$env:PGSSLMODE = 'verify-full'
$env:PGSSLROOTCERT = $newProjectCa
try {
  & pg_restore `
    --host '<disposable-project-direct-or-session-pooler-host>' `
    --port 5432 `
    --username '<approved-target-database-login>' `
    --dbname '<target-database-name>' `
    --password `
    --use-list $restoreList `
    --no-owner `
    --no-acl `
    --exit-on-error `
    --single-transaction `
    $dumpPath

  if ($LASTEXITCODE -ne 0) {
    throw 'Restore rehearsal failed. Preserve the disposable project and investigate; do not retry against the source.'
  }
} finally {
  if ($null -eq $previousPgSslMode) {
    Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
  } else {
    $env:PGSSLMODE = $previousPgSslMode
  }
  if ($null -eq $previousPgSslRootCert) {
    Remove-Item Env:PGSSLROOTCERT -ErrorAction SilentlyContinue
  } else {
    $env:PGSSLROOTCERT = $previousPgSslRootCert
  }
}
```

Do not use `--clean`, `--create`, or run a restore against the source project. If a reviewed restore list cannot be prepared safely, stop rather than broadening the restore or disabling TLS. Supabase's supported **Restore to a New Project** feature is an alternative for eligible projects with physical backups enabled; it creates a separate project and has plan/cost constraints. Review Supabase's warning that binary cloning can start external extensions/jobs after restore.

### Post-restore checks

- Confirm the restore command completed without errors and record target project identity without exposing credentials.
- Verify expected schemas, tables, row counts for approved synthetic/non-sensitive records, indexes, constraints, extensions, and application migration history.
- Reapply reviewed role provisioning and grants separately as needed. Set fresh passwords; do not expect custom-role passwords to be present in a Supabase backup.
- Keep the disposable project isolated. Do not connect the production/runtime API or enable external integrations until its security configuration is reviewed.
- Run the approved read-only API connection/role checks only after the runtime role and CA are configured for that disposable project. Exercise application behavior using synthetic test records.
- Have the project owner approve the recovery evidence before declaring the backup recoverable.

### Recovery limitations and rollback

- A logical dump is not a point-in-time physical snapshot; it captures one consistent database state while `pg_dump` runs.
- A `pg_dump` archive does not include global cluster objects such as role definitions/tablespaces, Supabase project configuration, service keys, Edge Functions, Storage object bytes, or other external integrations.
- Daily managed backups omit custom-role passwords. A manual dump does not make secrets recoverable.
- PITR restores an earlier state and loses later changes if applied to the source. Prefer a new-project restore/rehearsal to preserve the source.
- A logical restore can fail due to extension versions, Supabase-managed schemas, ownership/ACL differences, or provider restrictions. Do not retry with destructive flags or modify the source to work around a rehearsal failure.
- Restore duration, downtime, RPO, RTO, and costs depend on project size, plan, and actual recovery points. Establish target values with the project owner; none are verified for HSEHUB.

## 5. Exact first-backup steps for Danial

1. In Supabase Dashboard, verify the intended project and record its current plan, latest successful automatic backup timestamp, retention, and PITR recovery-point range. If no suitable managed backup is visible, note that; do not claim one exists.
2. Install PostgreSQL 17.x command-line tools using the official Windows installer instructions above. Open a new PowerShell window and confirm `pg_dump`, `pg_restore`, and `psql` all report version 17.x.
3. Confirm the approved Supabase CA file exists outside the repository. Choose an approved encrypted backup location outside the HSEHUB worktree with enough free space.
4. From Supabase **Connect**, select the correct database and copy only the non-secret host/database/user details into the command placeholders. Use Direct or Session Pooler, not Transaction Pooler. Have the password ready for the interactive prompt; do not paste it into a command or chat.
5. Run the custom-format backup command in §3 with TLS `verify-full` and the official CA. Stop if the command fails.
6. Run every archive verification command in §3. Confirm non-zero size, successful `pg_restore --list`, and SHA-256 manifest. Copy the dump, manifest, and TOC to the approved second encrypted location and verify the checksum again.
7. Treat this as **archive-readable, not restore-verified** until an approved DBA completes the §4 rehearsal in a separate disposable Supabase project and documents schema/data verification.
8. Send the project owner only the safe result summary (UTC timestamp, client/server major versions, file size, checksum, TOC result, second-copy result, restore-test status). Never send the database URL, password, CA contents, or backup itself through chat.
9. Keep role provisioning and migrations **NO-GO** until the project owner accepts the backup and recovery evidence and separately approves the next phase.

## References

- [Supabase Database Backups and PITR](https://supabase.com/docs/guides/platform/backups)
- [Supabase CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Supabase Restore to a New Project](https://supabase.com/docs/guides/platform/clone-project)
- [Supabase CLI installation](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [PostgreSQL 17 `pg_dump`](https://www.postgresql.org/docs/17/app-pgdump.html)
- [PostgreSQL 17 `pg_restore`](https://www.postgresql.org/docs/17/app-pgrestore.html)
- [PostgreSQL Windows downloads](https://www.postgresql.org/download/windows/)
