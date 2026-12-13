# HSEHUB Backup and Recovery Readiness

**Status: NO-GO for role provisioning or migrations.** No logical backup has been created or verified, and the Supabase plan, automatic-backup history, and PITR status have not been checked in the project Dashboard. This runbook prepares the first backup and recovery rehearsal; it does not perform either operation.

## Current readiness snapshot

| Item | Status |
| --- | --- |
| Supabase PostgreSQL version | Previously verified as PostgreSQL 17.12; not rechecked during this documentation task |
| Local `pg_dump`, `pg_restore`, `psql` | Not available on PATH |
| Local Supabase CLI | Not available on PATH |
| Local `age` encryption tool | Not available on PATH |
| OneDrive for Business sync root | `OneDriveCommercial` is not configured in the current process |
| Approved logical-backup credential | Not available; the backup script must stop until configured |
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

The current workstation check found Node.js `v24.21.0` and npm `11.19.0`; `pg_dump`, `pg_restore`, `psql`, `supabase`, and `age` were unavailable on PATH. The reported database version is PostgreSQL `17.12`.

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
   & (Join-Path $pgBin 'pg_dump.exe') --version
   & (Join-Path $pgBin 'pg_restore.exe') --version
   & (Join-Path $pgBin 'psql.exe') --version
   Get-Command (Join-Path $pgBin 'pg_dump.exe'), (Join-Path $pgBin 'pg_restore.exe'), (Join-Path $pgBin 'psql.exe')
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

The OneDrive workflow below also requires the `age` command-line encryption tool. Install it only through the organization's approved software process, using the official [age releases](https://github.com/FiloSottile/age/releases). The backup script requires explicit full paths to `pg_dump.exe`, `pg_restore.exe`, and `age.exe`; it does not select an arbitrary executable from `PATH`.

## Current procedure: OneDrive Business encrypted local-sync backup

### Architecture and security boundaries

- `Invoke-HsehubPostgresBackup.ps1` uses explicit database host, port, name, and a separately approved backup-only login. It never reads `DATABASE_URL` or `DATABASE_MIGRATION_URL` and rejects `postgres`, `hsehub_runtime`, `hsehub_migrator`, and `hsehub_schema_owner` as backup logins.
- Password authentication is through a local `PGPASSFILE` only. The script refuses `PGPASSWORD`, does not prompt, and uses `--no-password`; no password is placed in an argument, script, log, or OneDrive.
- `pg_dump` writes a temporary custom-format archive to a local staging directory on a BitLocker-protected volume. The script checks BitLocker status, immediately encrypts the archive to the configured `age` public recipient, and copies only the encrypted `.age` archive to the existing OneDrive folder. Plaintext is never written to the OneDrive path.
- The private `age` identity is needed only for verification/restoration. Keep it outside the repository and all OneDrive folders, restrict its NTFS ACL, and escrow a recoverable copy in the organization's approved secret/key-recovery system. The recipient file contains public keys only, but the script also keeps it outside OneDrive.
- Keep staging, logs, `PGPASSFILE`, CA and age-key paths outside OneDrive and the repository, and do not place them through a symbolic link, junction, or other reparse point. The scripts reject reparse points in those sensitive local paths.
- The script writes JSONL operational logs to a local directory. Logs contain safe status, tool versions, encrypted filename, checksum, and retention-review count; they omit database host, database name, user, paths, passwords, and connection strings.
- The script creates a unique name and refuses to overwrite. It never deletes existing backups. Incomplete encrypted copies are left with `.partial` names; a transfer failure retains the encrypted local staging copy for manual recovery. Cleanup checks that plaintext staging files are absent and fails the run if deletion cannot be verified. `Remove-Item` is not secure erasure, and a crash or power loss can bypass cleanup; BitLocker is mandatory but does not guarantee cleanup.
- A file present in the synced folder is **not proof** that OneDrive uploaded it. Every run reports `ONEDRIVE_SYNC_UNCONFIRMED`; confirm the remote copy in OneDrive separately.

These scripts are local tooling only. They do not create a database role, grant privileges, execute provisioning SQL, create scheduled tasks, or confirm remote OneDrive synchronization.

### Required database credential and permissions

No approved backup credential exists yet. The four application roles in `server/database/provision_roles.sql` are not backup roles. Do not use any of them, and do not automatically use the Supabase `postgres` login.

The project owner must obtain a dedicated backup-only credential through the approved Supabase/DBA process. It needs `CONNECT`, `USAGE` on each schema in scope, and `SELECT` on every table/partition, view/materialized view, and sequence to be backed up. Grant read access to large objects if they are used. It must not be used by Express or migrations. The owner/DBA must confirm that the selected login can read all required rows; PostgreSQL `pg_dump` disables row security by default and fails if it cannot bypass applicable RLS. Do not grant `BYPASSRLS` automatically. If complete read access is not approved, stop rather than making a partial archive.

The credential is supplied to libpq through a local password file referenced by `PGPASSFILE`, outside both the repository and OneDrive. Restrict its NTFS ACL to the backup account and authorized administrators. A secret manager that injects credentials to the process without writing them to disk is preferable if it supports libpq. Do not put a password into a libpq service file.

### Configuration

The script defaults to Windows' `OneDriveCommercial` environment variable as the business sync root; it does not contain a personal user path. Its `-OneDriveRoot` and `-DestinationPath` parameters can override environment settings for a manual invocation or a future task action. Configure `HSEHUB_ONEDRIVE_BACKUP_DIR` to an **already existing** directory below that root. For example, in the current PowerShell session:

```powershell
$env:HSEHUB_ONEDRIVE_BACKUP_DIR = Join-Path $env:OneDriveCommercial 'HSEHUB\Backups'
```

Confirm the folder is the intended company OneDrive/SharePoint sync location before use. The scripts reject a missing sync root, a destination outside the business root, or a destination directory that does not already exist. Do not point the destination at a personal OneDrive folder.

Configure these non-secret settings in the approved Windows user/task environment, not in `server/.env`:

| Variable | Purpose |
| --- | --- |
| `HSEHUB_ONEDRIVE_BACKUP_DIR` | Existing backup folder under `OneDriveCommercial` |
| `HSEHUB_BACKUP_DB_HOST`, `HSEHUB_BACKUP_DB_PORT`, `HSEHUB_BACKUP_DB_NAME`, `HSEHUB_BACKUP_DB_USER` | DBA-approved backup connection coordinates and dedicated login |
| `PGPASSFILE` | Protected local libpq password file; never place it in the repository or OneDrive |
| `HSEHUB_BACKUP_CA_CERT_PATH` | Official CA certificate downloaded for the intended Supabase project |
| `HSEHUB_PG_DUMP_PATH`, `HSEHUB_PG_RESTORE_PATH` | Full paths to PostgreSQL 17.x client executables |
| `HSEHUB_AGE_PATH` | Full path to the approved `age.exe` |
| `HSEHUB_BACKUP_AGE_RECIPIENTS_FILE` | Full path to the `age` public recipient file, outside repository and OneDrive |
| `HSEHUB_BACKUP_AGE_IDENTITY_FILE` | Full path to the private identity, used by verification only; outside repository and OneDrive |
| `HSEHUB_BACKUP_STAGING_DIR` | Local temporary directory on a BitLocker-protected volume |
| `HSEHUB_BACKUP_LOG_DIR` | Local log directory, outside repository and OneDrive |
| `HSEHUB_BACKUP_RETENTION_DAYS` | Owner-approved retention review threshold; no automatic deletion occurs |

The database user setting is required and is not inferred from application settings. The script rejects the known application/admin login names but cannot independently prove DBA approval or effective grants; keep that approval in the authorized operations record.

Generate and escrow the `age` identity only after the owner has approved key custody and recovery. The private identity must be readable by the verification/restoration operator but must never be copied into the OneDrive folder or made available to the recurring backup task. The backup process needs only the public recipient file. Loss of the identity makes the encrypted backups unrecoverable.

After installing the approved `age` package, an authorized operator can generate the identity and derive its public recipient. Select an encrypted local key directory outside the repository and every OneDrive root; do not run this until escrow and recovery access have been approved:

```powershell
$ageDirectory = Split-Path -Parent $env:HSEHUB_AGE_PATH
$ageKeygen = Join-Path $ageDirectory 'age-keygen.exe'
$keyDirectory = Join-Path $env:LOCALAPPDATA 'HSEHUB\BackupKeys'
$identityFile = Join-Path $keyDirectory 'backup-identity.txt'
$recipientsFile = Join-Path $keyDirectory 'backup-recipients.txt'
New-Item -ItemType Directory -Path $keyDirectory -Force | Out-Null
& $ageKeygen -o $identityFile
if ($LASTEXITCODE -ne 0) { throw 'age identity generation failed.' }
& $ageKeygen -y $identityFile | Set-Content -LiteralPath $recipientsFile -Encoding ascii
if ($LASTEXITCODE -ne 0) { throw 'age recipient derivation failed.' }
```

Restrict the private identity's NTFS ACL to the designated verification/restoration operator, SYSTEM, and authorized administrators. Inspect inherited and effective permissions on both the identity and its parent directory; remove broad read/write access. Place an independent recovery copy in the approved key vault or offline escrow, separate from this PC and every OneDrive folder. The public recipient file can be regenerated from the identity, but keep its path outside the backup folder as well. Never print, paste, commit, or upload the private identity.

The scripts check that key files are outside the repository and OneDrive and do not traverse reparse points, but they do **not** inspect or enforce NTFS ACLs or prove that escrow exists. Before the first production backup, an authorized alternate operator must retrieve the escrow copy on a separate approved workstation and run the key-pair preflight against the configured public recipient. Repeat this recovery check after key rotation. Retain each old identity for as long as any archive encrypted to its recipient must remain recoverable.

### Manual age key-pair preflight

Before the first backup, and after changing either the identity or recipient file, an authorized operator should run the standalone preflight. It uses `age-keygen -y` to derive the public recipient from the supplied private identity and confirms that recipient is present in the configured public-recipient file. The check does not generate keys, encrypt/decrypt an archive, or run as part of the recurring backup task. It outputs only a match status and count; it does not display key material.

```powershell
$ageDirectory = Split-Path -Parent $env:HSEHUB_AGE_PATH
powershell.exe -NoProfile -File .\scripts\backup\Test-HsehubAgeKeyPair.ps1 `
  -OneDriveRoot $env:OneDriveCommercial `
  -IdentityPath $env:HSEHUB_BACKUP_AGE_IDENTITY_FILE `
  -RecipientsPath $env:HSEHUB_BACKUP_AGE_RECIPIENTS_FILE `
  -AgeKeygenPath (Join-Path $ageDirectory 'age-keygen.exe')
```

The private identity is supplied only to this separately invoked manual check and the manual archive verifier. Do not add it to the scheduled backup action or the backup script's environment. A successful key-pair preflight verifies the configured recipient relationship only; it does not prove that every later archive can be decrypted or that the escrow copy is recoverable.

The protected `PGPASSFILE` is a libpq password file outside OneDrive and the repository. Create it locally only after the backup login is approved, with the password supplied through the approved secret process and a restrictive NTFS ACL. Do not put that value in this guide, a command, a service file, an environment file, or OneDrive. The script fails if `PGPASSFILE` is absent and will not fall back to `DATABASE_URL`, `DATABASE_MIGRATION_URL`, `PGPASSWORD`, or an interactive prompt.

### Daily backup procedure

After all prerequisites above are approved and configured, run manually:

```powershell
powershell.exe -NoProfile -File .\scripts\backup\Invoke-HsehubPostgresBackup.ps1
```

The script requires PostgreSQL 17.x `pg_dump` and `pg_restore`, validates their versions, enforces TLS `verify-full` with the supplied CA, rejects transaction-pooler port 6543, and fails before dumping if required configuration, credentials, tools, BitLocker, or destination are missing. It creates a custom-format archive, checks the archive TOC, encrypts it with `age`, checks the encrypted output is non-empty, computes SHA-256 over the encrypted file, copies it through a `.partial` name, verifies the copied hash, then finalizes the archive and checksum sidecar.

With the private identity intentionally excluded from the recurring task, the backup script does not decrypt-test each encrypted archive before placing it in the OneDrive sync folder. A successful `age` exit status and non-empty output do not by themselves prove that the private recovery identity can decrypt that specific archive. The separate key-pair preflight checks the configured identity/recipient match; use the manual archive verification procedure below to test each actual archive.

The OneDrive directory must be writable. The script verifies write access during the encrypted copy operation; if that operation fails, it reports a safe failure phase and retains only encrypted partial/staging output. It does not expose raw tool errors in logs because those can include connection details. Use a controlled diagnostic process rather than copying raw errors into chat or tickets.

The retention setting is a review threshold only. The script reports how many older encrypted archives merit review; it never prunes or deletes them. A retention/deletion policy needs separate owner approval and must preserve enough independently verified recovery points.

No scheduled task has been created. Before scheduling, approve the Windows service/user account, secure credential access, OneDrive sign-in/sync behavior, missed-run alerting, log monitoring, and key recovery. A daily task must not be treated as successful solely because it exited after writing a local file.

### Local archive verification and OneDrive sync confirmation

Run the separate verifier against the encrypted archive and its `.sha256` sidecar:

```powershell
powershell.exe -NoProfile -File .\scripts\backup\Test-HsehubPostgresBackup.ps1 `
  -BackupPath (Join-Path $env:HSEHUB_ONEDRIVE_BACKUP_DIR '<encrypted-archive-name>.dump.age')
```

The verifier checks the encrypted file's SHA-256 against its sidecar, decrypts to the BitLocker-protected local staging folder, and runs `pg_restore --list` using PostgreSQL 17.x. It checks that its temporary plaintext file is absent before returning success; a cleanup error fails verification and is reported without exposing paths or key material. Ordinary file deletion is not secure erasure, and a crash or power loss can bypass cleanup. Its success means **local archive verification only**; its output explicitly says OneDrive sync remains unverified.

To establish cloud-copy evidence, open OneDrive on the web and verify the exact encrypted archive and checksum sidecar are present. For stronger integrity evidence, download both from OneDrive to a separate BitLocker-protected staging location and run the verifier with `-DownloadedFromOneDriveWeb`. The verifier checks the downloaded files locally, but does not independently prove their origin; retain the operator's OneDrive web confirmation separately.

If OneDrive is paused, offline, out of quota, or reports a sync error:

1. Keep the run result as **sync unconfirmed**; do not treat the local file as an off-device backup.
2. Do not overwrite or delete the archive, `.partial` files, or earlier backups automatically.
3. Resolve the sync issue with the OneDrive owner, wait for the full encrypted archive and sidecar to appear online, then verify the downloaded cloud copy.
4. If the backup cannot be transferred, retain any encrypted local staging artifact on the protected volume and retry under an approved procedure. If it is incomplete or absent, produce a new unique backup after service is restored; never promote a partial file.

### Restore rehearsal and key recovery

Use a **new disposable Supabase project**, never the source. Treat restored data as sensitive, restrict project access, and keep production integrations disconnected. Match PostgreSQL 17.x, confirm target capacity/region, official target CA, extension availability, and project-owner approval. Verify the encrypted cloud copy and SHA-256 before decryption.

1. Run the verifier first. If verifying a downloaded OneDrive copy, use `-DownloadedFromOneDriveWeb`; otherwise the input must be in the configured business sync tree.
2. Provision the HSEHUB roles and bootstrap `hsehub_meta` only in the disposable target, using the reviewed order in [SUPABASE_SETUP.md](./SUPABASE_SETUP.md). Do not use the backup login for restore.
3. Review the `pg_restore --list` output with the project owner/DBA. Exclude schema/extension entries already created by target bootstrap and any Supabase-managed objects. Stop if collisions, unexpected objects, or required extensions are unclear.
4. Decrypt the archive to the BitLocker-protected staging folder using the escrowed identity. Use an approved restore login that can `SET ROLE hsehub_schema_owner`; restore with `--role=hsehub_schema_owner --no-owner --no-acl --exit-on-error --single-transaction` and a DBA-reviewed `--use-list`. The `hsehub_migrator` login may be used for an explicitly approved restore after target roles are provisioned; it must never be used to take the backup. Never use `--clean` or `--create`.
5. Apply the reviewed runtime grants separately, then verify schema/table/ledger ownership, extensions, constraints, indexes, migration history, and approved data checks. Run only synthetic application tests against the disposable project.
6. Preserve the target and evidence until the owner accepts the rehearsal. After approval, remove the disposable project and local plaintext through the organization's approved data-handling procedure.

Example manual restore invocation after an owner-reviewed restore list is prepared. Fill only non-secret connection coordinates locally; `--password` prompts interactively. `pg_restore` does not use the backup login:

```powershell
$plainDump = Join-Path $env:HSEHUB_BACKUP_STAGING_DIR 'hsehub-restore-rehearsal.dump'
$encryptedArchive = Join-Path $env:HSEHUB_ONEDRIVE_BACKUP_DIR '<verified-archive>.dump.age'
$restoreList = Join-Path $env:HSEHUB_BACKUP_STAGING_DIR 'hsehub-reviewed-restore-list.txt'
$newProjectCa = '<official disposable-project CA path>'
$previousPgSslMode = $env:PGSSLMODE
$previousPgSslRootCert = $env:PGSSLROOTCERT

try {
  & $env:HSEHUB_AGE_PATH `
    --decrypt `
    --identity $env:HSEHUB_BACKUP_AGE_IDENTITY_FILE `
    --output $plainDump `
    $encryptedArchive
  if ($LASTEXITCODE -ne 0) { throw 'Archive decryption failed.' }

  $toc = & $env:HSEHUB_PG_RESTORE_PATH --list $plainDump
  if ($LASTEXITCODE -ne 0) { throw 'Could not produce the local archive TOC.' }
  $toc | Set-Content -LiteralPath $restoreList -Encoding utf8

  # A DBA must review/edit this TOC before it is used as --use-list.
  $env:PGSSLMODE = 'verify-full'
  $env:PGSSLROOTCERT = $newProjectCa
  & $env:HSEHUB_PG_RESTORE_PATH `
    --host '<disposable-project-direct-or-session-pooler-host>' `
    --port 5432 `
    --username '<approved-target-restore-login>' `
    --dbname '<target-database-name>' `
    --role hsehub_schema_owner `
    --password `
    --use-list $restoreList `
    --no-owner `
    --no-acl `
    --exit-on-error `
    --single-transaction `
    $plainDump
  if ($LASTEXITCODE -ne 0) { throw 'Restore rehearsal failed; preserve the disposable project and investigate.' }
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

The sample deliberately does not execute the restore-list output as-is. The reviewer must remove pre-created schema/extension entries and confirm required dependencies before running `pg_restore`. If the archive cannot be mapped safely to the prepared target ownership, stop; do not broaden the list or restore over the source. Keep plaintext staging on BitLocker while investigating a failure; after successful validation, remove it through the approved data-handling procedure.

The `--role=hsehub_schema_owner` requirement matters: using `--no-owner` without role switching would make the restore login own the restored objects, breaking HSEHUB's ownership checks and runtime grants. The target schema and extension bootstrap must be prepared first, and the reviewed list must omit conflicting pre-created schema/extension items. If the owner/DBA cannot approve this ownership-preserving restore sequence, the logical backup is **not restore-verified**. Do not improvise ownership changes on the source.

For managed-backup/PITR recovery, use the Dashboard's restore-to-new-project option if available and test its resulting roles, settings, and ownership separately. Restoring PITR onto the source replaces later data and causes downtime; obtain owner approval and confirm the exact recovery point before any in-place restore.

## Legacy manual custom-format procedure (not the OneDrive workflow)

> **Do not direct the following plaintext-dump commands to OneDrive.** They are retained as a manually controlled encrypted-media reference only. The supported OneDrive procedure is the encrypted script workflow above; it writes the custom dump to local BitLocker staging and encrypts before copying to OneDrive.

## 3. Create and verify a custom-format logical backup

> **Legacy manual workflow:** do not use this command for the OneDrive workflow. It writes a plaintext archive before any at-rest protection. The supported OneDrive method is the encrypted script procedure above. Never point this legacy command at any OneDrive-synced path.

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

## 4. Legacy manual recovery runbook

> This section applies only to a previously approved manually protected archive. For the current OneDrive workflow, use the encrypted restore and ownership steps above; never restore the OneDrive `.age` file directly.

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
2. Obtain owner/DBA approval for a separate backup-only login and its complete read scope. This role does not currently exist; do not use `postgres`, runtime, or migration credentials, and do not create the role through this workflow.
3. Install PostgreSQL 17.x command-line tools and approved `age` using the procedures above. Verify the full paths and versions of `pg_dump`, `pg_restore`, and `age`.
4. Choose a BitLocker-protected local staging folder, the existing company OneDrive folder, and the approved `age` key custody/recovery method. Generate no key until custody and escrow are approved.
5. Configure the non-secret environment settings and protected local `PGPASSFILE`. Confirm the project CA, OneDrive root, destination, client paths, recipient file, and retention threshold. The scripts intentionally stop while any required credential/configuration is missing.
6. Run `Invoke-HsehubPostgresBackup.ps1`. Confirm it reports an encrypted archive, SHA-256, and the literal state `ONEDRIVE_SYNC_UNCONFIRMED`; inspect its safe local log.
7. Run `Test-HsehubPostgresBackup.ps1` to verify local checksum, decryption, and archive TOC. Confirm the cloud copy separately in OneDrive web; optionally download it and verify with `-DownloadedFromOneDriveWeb`.
8. Complete the disposable-project restore rehearsal and verify HSEHUB ownership, grants, extensions, migration ledger, and approved data checks. Record tool/server versions, encrypted file size/hash, cloud-copy result, restore evidence, RPO/RTO, and owner acceptance in the authorized operations record.
9. Keep role provisioning and migrations **NO-GO** until the project owner accepts all evidence and separately approves the next phase. Do not create a scheduled task as part of this setup.

## References

- [Supabase Database Backups and PITR](https://supabase.com/docs/guides/platform/backups)
- [Supabase CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Supabase Restore to a New Project](https://supabase.com/docs/guides/platform/clone-project)
- [Supabase CLI installation](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [PostgreSQL 17 `pg_dump`](https://www.postgresql.org/docs/17/app-pgdump.html)
- [PostgreSQL 17 `pg_restore`](https://www.postgresql.org/docs/17/app-pgrestore.html)
- [PostgreSQL Windows downloads](https://www.postgresql.org/download/windows/)
- [age releases and documentation](https://github.com/FiloSottile/age)
