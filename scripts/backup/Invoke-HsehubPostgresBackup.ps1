#requires -Version 5.1
[CmdletBinding()]
param(
  [string]$DestinationPath = $env:HSEHUB_ONEDRIVE_BACKUP_DIR,
  [string]$OneDriveRoot = $env:OneDriveCommercial,
  [string]$StagingPath = $env:HSEHUB_BACKUP_STAGING_DIR,
  [string]$LogDirectory = $env:HSEHUB_BACKUP_LOG_DIR,
  [string]$DatabaseHost = $env:HSEHUB_BACKUP_DB_HOST,
  [string]$DatabasePort = $env:HSEHUB_BACKUP_DB_PORT,
  [string]$DatabaseName = $env:HSEHUB_BACKUP_DB_NAME,
  [string]$DatabaseUser = $env:HSEHUB_BACKUP_DB_USER,
  [string]$PasswordFile = $env:PGPASSFILE,
  [string]$CaCertificatePath = $env:HSEHUB_BACKUP_CA_CERT_PATH,
  [string]$PgDumpPath = $env:HSEHUB_PG_DUMP_PATH,
  [string]$PgRestorePath = $env:HSEHUB_PG_RESTORE_PATH,
  [string]$AgePath = $env:HSEHUB_AGE_PATH,
  [string]$AgeRecipientsPath = $env:HSEHUB_BACKUP_AGE_RECIPIENTS_FILE,
  [string]$RetentionDays = $env:HSEHUB_BACKUP_RETENTION_DAYS
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'Hsehub.Backup.Common.psm1') -Force

$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$phase = 'preflight'
$dumpPath = $null
$encryptedLocalPath = $null
$manifestLocalPath = $null
$destinationPartialPath = $null
$manifestPartialPath = $null
$logPath = $null
$preserveEncryptedLocal = $false
$backupResult = $null
$savedEnvironment = @{
  PGPASSFILE = $env:PGPASSFILE
  PGSSLMODE = $env:PGSSLMODE
  PGSSLROOTCERT = $env:PGSSLROOTCERT
}

try {
  if (-not $LogDirectory) {
    $LogDirectory = Join-Path $env:LOCALAPPDATA 'HSEHUB\BackupLogs'
  }
  if (-not $StagingPath) {
    $StagingPath = Join-Path $env:LOCALAPPDATA 'HSEHUB\BackupStaging'
  }
  if (-not $OneDriveRoot) {
    throw 'OneDrive for Business sync root is unavailable.'
  }
  $OneDriveRoot = Get-HsehubFullPath -Path $OneDriveRoot -SettingName 'OneDriveCommercial'
  if (-not (Test-Path -LiteralPath $OneDriveRoot -PathType Container)) {
    throw 'OneDrive for Business sync root does not exist.'
  }
  Assert-HsehubPathOutside -Path $OneDriveRoot -Roots @($repositoryRoot) -SettingName 'OneDrive sync root'
  $knownSyncRoots = @($OneDriveRoot, $env:OneDrive)
  if (-not $DestinationPath) {
    $DestinationPath = Join-Path $OneDriveRoot 'HSEHUB\Backups'
  }
  $DestinationPath = Get-HsehubFullPath -Path $DestinationPath -SettingName 'HSEHUB_ONEDRIVE_BACKUP_DIR'
  if (-not (Test-HsehubPathWithin -Path $DestinationPath -Root $OneDriveRoot)) {
    throw 'The backup destination must be inside the OneDrive for Business sync root.'
  }
  if (-not (Test-Path -LiteralPath $DestinationPath -PathType Container)) {
    throw 'The configured OneDrive backup folder must already exist.'
  }
  $StagingPath = Get-HsehubFullPath -Path $StagingPath -SettingName 'HSEHUB_BACKUP_STAGING_DIR'
  $LogDirectory = Get-HsehubFullPath -Path $LogDirectory -SettingName 'HSEHUB_BACKUP_LOG_DIR'
  Assert-HsehubPathOutside -Path $StagingPath -Roots (@($repositoryRoot) + $knownSyncRoots) -SettingName 'Staging directory'
  Assert-HsehubPathOutside -Path $LogDirectory -Roots (@($repositoryRoot) + $knownSyncRoots) -SettingName 'Log directory'
  Assert-HsehubNoReparsePoints -Path $StagingPath -SettingName 'Staging directory'
  Assert-HsehubNoReparsePoints -Path $LogDirectory -SettingName 'Log directory'
  Assert-HsehubBitLockerVolume -DirectoryPath $StagingPath

  if (-not (Test-Path -LiteralPath $StagingPath -PathType Container)) {
    New-Item -ItemType Directory -Path $StagingPath -Force | Out-Null
  }
  if (-not (Test-Path -LiteralPath $LogDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $LogDirectory -Force | Out-Null
  }
  $logPath = Join-Path $LogDirectory ("hsehub-backup-{0}.jsonl" -f [DateTime]::UtcNow.ToString('yyyyMMdd'))
  Assert-HsehubNoReparsePoints -Path $logPath -SettingName 'Backup log'

  if ([string]::IsNullOrWhiteSpace($DatabaseHost) -or $DatabaseHost -match '://|@|\s') {
    throw 'HSEHUB_BACKUP_DB_HOST must be a host name or IP address, not a connection string.'
  }
  if ([string]::IsNullOrWhiteSpace($DatabaseName) -or $DatabaseName -notmatch '^[A-Za-z0-9_][A-Za-z0-9_$-]*$') {
    throw 'HSEHUB_BACKUP_DB_NAME must be a database name, not a connection string.'
  }
  if ([string]::IsNullOrWhiteSpace($DatabaseUser)) {
    throw 'The approved backup database login must be configured.'
  }
  if ($DatabaseUser -match '^(postgres|hsehub_runtime|hsehub_migrator|hsehub_schema_owner)(\.|$)') {
    throw 'The backup login must be a separately approved backup-only identity.'
  }
  if ($DatabasePort -notmatch '^\d+$' -or [int]$DatabasePort -lt 1 -or [int]$DatabasePort -gt 65535) {
    throw 'HSEHUB_BACKUP_DB_PORT must be a valid TCP port.'
  }
  if ([int]$DatabasePort -eq 6543) {
    throw 'The transaction pooler must not be used for database backups.'
  }
  if ([string]::IsNullOrWhiteSpace($PasswordFile) -or -not (Test-Path -LiteralPath $PasswordFile -PathType Leaf)) {
    throw 'An approved local PGPASSFILE is required; no password prompt or fallback is used.'
  }
  if (Test-Path Env:PGPASSWORD) {
    throw 'PGPASSWORD must not be set; configure a protected local PGPASSFILE instead.'
  }
  if ([string]::IsNullOrWhiteSpace($CaCertificatePath) -or -not (Test-Path -LiteralPath $CaCertificatePath -PathType Leaf)) {
    throw 'The official Supabase CA certificate is missing.'
  }
  if ([string]::IsNullOrWhiteSpace($AgeRecipientsPath) -or -not (Test-Path -LiteralPath $AgeRecipientsPath -PathType Leaf)) {
    throw 'The age public-recipient file is missing.'
  }
  foreach ($externalPath in @($PasswordFile, $CaCertificatePath, $AgeRecipientsPath)) {
    $resolvedExternalPath = [IO.Path]::GetFullPath($externalPath)
    Assert-HsehubPathOutside -Path $resolvedExternalPath -Roots (@($repositoryRoot) + $knownSyncRoots) -SettingName 'Credential, certificate, or key file'
    Assert-HsehubNoReparsePoints -Path $resolvedExternalPath -SettingName 'Credential, certificate, or key file'
  }
  if ($RetentionDays -notmatch '^\d+$' -or [int]$RetentionDays -lt 1 -or [int]$RetentionDays -gt 3650) {
    throw 'HSEHUB_BACKUP_RETENTION_DAYS must be configured from 1 through 3650.'
  }

  $pgDump = Resolve-HsehubExecutable -Path $PgDumpPath -SettingName 'HSEHUB_PG_DUMP_PATH'
  $pgRestore = Resolve-HsehubExecutable -Path $PgRestorePath -SettingName 'HSEHUB_PG_RESTORE_PATH'
  $age = Resolve-HsehubExecutable -Path $AgePath -SettingName 'HSEHUB_AGE_PATH'
  $pgDumpVersion = Get-HsehubPostgresVersion -Executable $pgDump -ToolName 'pg_dump'
  $pgRestoreVersion = Get-HsehubPostgresVersion -Executable $pgRestore -ToolName 'pg_restore'
  $ageVersion = (& $age --version 2>$null | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($ageVersion)) {
    throw 'The age encryption tool version check failed.'
  }

  $runId = '{0}-{1}' -f [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssZ'), [Guid]::NewGuid().ToString('N').Substring(0, 8)
  $fileName = "hsehub-$runId.dump.age"
  $dumpPath = Join-Path $StagingPath "hsehub-$runId.dump.partial"
  $encryptedLocalPath = Join-Path $StagingPath $fileName
  $manifestLocalPath = Join-Path $StagingPath "$fileName.sha256"
  $destinationFinalPath = Join-Path $DestinationPath $fileName
  $destinationManifestPath = "$destinationFinalPath.sha256"
  $destinationPartialPath = "$destinationFinalPath.partial"
  $manifestPartialPath = "$destinationManifestPath.partial"

  foreach ($candidate in @($destinationFinalPath, $destinationManifestPath, $destinationPartialPath, $manifestPartialPath)) {
    if (Test-Path -LiteralPath $candidate) {
      throw 'A generated backup path already exists; refusing to overwrite it.'
    }
  }

  $phase = 'dump'
  $env:PGPASSFILE = [IO.Path]::GetFullPath($PasswordFile)
  $env:PGSSLMODE = 'verify-full'
  $env:PGSSLROOTCERT = [IO.Path]::GetFullPath($CaCertificatePath)
  & $pgDump `
    --host $DatabaseHost `
    --port $DatabasePort `
    --username $DatabaseUser `
    --dbname $DatabaseName `
    --format=custom `
    --file $dumpPath `
    --no-password *> $null
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $dumpPath -PathType Leaf)) {
    throw 'pg_dump failed or did not produce an archive.'
  }
  if ((Get-Item -LiteralPath $dumpPath).Length -le 0) {
    throw 'pg_dump produced an empty archive.'
  }

  $phase = 'archive-check'
  & $pgRestore --list $dumpPath *> $null
  if ($LASTEXITCODE -ne 0) {
    throw 'The PostgreSQL 17 archive table of contents check failed.'
  }

  $phase = 'encryption'
  & $age --recipients-file $AgeRecipientsPath --output $encryptedLocalPath $dumpPath *> $null
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $encryptedLocalPath -PathType Leaf)) {
    throw 'Client-side age encryption failed.'
  }
  $encryptedItem = Get-Item -LiteralPath $encryptedLocalPath
  if ($encryptedItem.Length -le 0) {
    throw 'The encrypted archive is empty.'
  }
  $hash = (Get-FileHash -LiteralPath $encryptedLocalPath -Algorithm SHA256).Hash
  "$hash  $fileName" | Set-Content -LiteralPath $manifestLocalPath -Encoding ascii

  $phase = 'onedrive-copy'
  Copy-Item -LiteralPath $encryptedLocalPath -Destination $destinationPartialPath -NoClobber -ErrorAction Stop
  $copiedHash = (Get-FileHash -LiteralPath $destinationPartialPath -Algorithm SHA256).Hash
  if ($copiedHash -ne $hash) {
    throw 'The encrypted OneDrive-folder copy failed its SHA-256 comparison.'
  }
  Move-Item -LiteralPath $destinationPartialPath -Destination $destinationFinalPath -NoClobber -ErrorAction Stop
  Copy-Item -LiteralPath $manifestLocalPath -Destination $manifestPartialPath -NoClobber -ErrorAction Stop
  Move-Item -LiteralPath $manifestPartialPath -Destination $destinationManifestPath -NoClobber -ErrorAction Stop

  $retentionCutoff = [DateTime]::UtcNow.AddDays(-[int]$RetentionDays)
  $retentionReviewCount = @(
    Get-ChildItem -LiteralPath $DestinationPath -Filter 'hsehub-*.dump.age' -File |
      Where-Object { $_.LastWriteTimeUtc -lt $retentionCutoff }
  ).Count
  $backupResult = [PSCustomObject]@{
    Status = 'ENCRYPTED_ARCHIVE_STAGED; ONEDRIVE_SYNC_UNCONFIRMED'
    Artifact = $fileName
    SHA256 = $hash
    SizeBytes = $encryptedItem.Length
    RetentionReviewCount = $retentionReviewCount
    Log = [IO.Path]::GetFileName($logPath)
  }
} catch {
  if ($phase -eq 'onedrive-copy' -and $encryptedLocalPath -and (Test-Path -LiteralPath $encryptedLocalPath -PathType Leaf)) {
    $preserveEncryptedLocal = $true
  }
  $failedArtifact = $null
  if ($preserveEncryptedLocal) {
    $failedArtifact = [IO.Path]::GetFileName($encryptedLocalPath)
  }
  if ($logPath -and (Test-Path -LiteralPath (Split-Path -Parent $logPath) -PathType Container)) {
    try {
      Write-HsehubBackupLog -Path $logPath -Event 'BACKUP_FAILED' -Details @{
        phase = $phase
        encryptedStagingArtifactRetained = $preserveEncryptedLocal
        artifact = $failedArtifact
      }
    } catch {
      Write-Error 'Backup failed; a safe log entry could not be written.'
    }
  }
  throw "Backup failed during $phase. No database or credential details were written to the log."
} finally {
  $plaintextCleanupFailed = $false
  try {
    if ($dumpPath) {
      Remove-HsehubPlaintextFile -Path $dumpPath -SettingName 'Temporary plaintext archive'
    }
  } catch {
    $plaintextCleanupFailed = $true
  }
  if (-not $preserveEncryptedLocal -and $manifestLocalPath -and (Test-Path -LiteralPath $manifestLocalPath -PathType Leaf)) {
    Remove-Item -LiteralPath $manifestLocalPath -Force -ErrorAction SilentlyContinue
  }
  if (-not $preserveEncryptedLocal -and $encryptedLocalPath -and (Test-Path -LiteralPath $encryptedLocalPath -PathType Leaf)) {
    Remove-Item -LiteralPath $encryptedLocalPath -Force -ErrorAction SilentlyContinue
  }
  foreach ($name in @('PGPASSFILE', 'PGSSLMODE', 'PGSSLROOTCERT')) {
    $previous = $savedEnvironment[$name]
    if ($null -eq $previous) {
      Remove-Item "Env:$name" -ErrorAction SilentlyContinue
    } else {
      Set-Item "Env:$name" -Value $previous
    }
  }
  if ($plaintextCleanupFailed) {
    if ($logPath -and (Test-Path -LiteralPath (Split-Path -Parent $logPath) -PathType Container)) {
      try {
        Write-HsehubBackupLog -Path $logPath -Event 'BACKUP_FAILED' -Details @{
          phase = 'plaintext-cleanup'
          plaintextCleanupVerified = $false
        }
      } catch {
        Write-Error 'Backup failed; plaintext cleanup could not be verified and the safe failure log could not be written.'
      }
    }
    throw 'Backup failed because plaintext cleanup could not be verified. Do not treat this run as successful.'
  }
}

if ($backupResult) {
  Write-HsehubBackupLog -Path $logPath -Event 'ENCRYPTED_ARCHIVE_STAGED_SYNC_UNCONFIRMED' -Details @{
    artifact = $fileName
    sha256 = $hash
    bytes = $encryptedItem.Length
    pgDumpVersion = $pgDumpVersion
    pgRestoreVersion = $pgRestoreVersion
    ageVersion = $ageVersion
    retentionDays = [int]$RetentionDays
    retentionReviewCount = $retentionReviewCount
    syncState = 'Not verified; confirm in OneDrive'
  }
  $backupResult
}
