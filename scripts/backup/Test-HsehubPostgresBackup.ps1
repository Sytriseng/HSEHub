#requires -Version 5.1
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$BackupPath,
  [string]$IdentityPath = $env:HSEHUB_BACKUP_AGE_IDENTITY_FILE,
  [string]$OneDriveRoot = $env:OneDriveCommercial,
  [string]$StagingPath = $env:HSEHUB_BACKUP_STAGING_DIR,
  [string]$PgRestorePath = $env:HSEHUB_PG_RESTORE_PATH,
  [string]$AgePath = $env:HSEHUB_AGE_PATH,
  [switch]$DownloadedFromOneDriveWeb
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'Hsehub.Backup.Common.psm1') -Force

$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$plainPath = $null
$verificationResult = $null

try {
  $BackupPath = Get-HsehubFullPath -Path $BackupPath -SettingName 'BackupPath'
  if ($DownloadedFromOneDriveWeb) {
    Assert-HsehubPathOutside -Path $BackupPath -Roots @($repositoryRoot) -SettingName 'Downloaded archive'
  } else {
    if (-not $OneDriveRoot -or -not (Test-Path -LiteralPath $OneDriveRoot -PathType Container)) {
      throw 'OneDrive for Business sync root is unavailable.'
    }
    $OneDriveRoot = Get-HsehubFullPath -Path $OneDriveRoot -SettingName 'OneDriveCommercial'
    Assert-HsehubPathOutside -Path $OneDriveRoot -Roots @($repositoryRoot) -SettingName 'OneDrive sync root'
    if (-not (Test-HsehubPathWithin -Path $BackupPath -Root $OneDriveRoot)) {
      throw 'The backup archive must be inside the OneDrive for Business sync root.'
    }
  }
  if ([IO.Path]::GetExtension($BackupPath) -ne '.age' -or $BackupPath.EndsWith('.partial', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Only completed encrypted .age archives can be verified.'
  }
  if (-not (Test-Path -LiteralPath $BackupPath -PathType Leaf)) {
    throw 'The encrypted archive is not present locally.'
  }
  $manifestPath = "$BackupPath.sha256"
  if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw 'The archive SHA-256 manifest is missing.'
  }

  if (-not $StagingPath) {
    $StagingPath = Join-Path $env:LOCALAPPDATA 'HSEHUB\BackupStaging'
  }
  $StagingPath = Get-HsehubFullPath -Path $StagingPath -SettingName 'HSEHUB_BACKUP_STAGING_DIR'
  $knownSyncRoots = @($OneDriveRoot, $env:OneDrive)
  Assert-HsehubPathOutside -Path $StagingPath -Roots (@($repositoryRoot) + $knownSyncRoots) -SettingName 'Staging directory'
  Assert-HsehubNoReparsePoints -Path $StagingPath -SettingName 'Staging directory'
  Assert-HsehubBitLockerVolume -DirectoryPath $StagingPath
  if (-not (Test-Path -LiteralPath $StagingPath -PathType Container)) {
    New-Item -ItemType Directory -Path $StagingPath -Force | Out-Null
  }
  $IdentityPath = Get-HsehubFullPath -Path $IdentityPath -SettingName 'Age identity file'
  Assert-HsehubNoReparsePoints -Path $IdentityPath -SettingName 'Age identity file'
  if (-not (Test-Path -LiteralPath $IdentityPath -PathType Leaf)) {
    throw 'The age decryption identity file is unavailable.'
  }
  Assert-HsehubPathOutside -Path $IdentityPath -Roots (@($repositoryRoot) + $knownSyncRoots) -SettingName 'Age identity file'

  $pgRestore = Resolve-HsehubExecutable -Path $PgRestorePath -SettingName 'HSEHUB_PG_RESTORE_PATH'
  $age = Resolve-HsehubExecutable -Path $AgePath -SettingName 'HSEHUB_AGE_PATH'
  $pgRestoreVersion = Get-HsehubPostgresVersion -Executable $pgRestore -ToolName 'pg_restore'
  $ageVersion = (& $age --version 2>$null | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($ageVersion)) {
    throw 'The age encryption tool version check failed.'
  }

  $manifest = Get-Content -LiteralPath $manifestPath -TotalCount 1 -ErrorAction Stop
  if (($manifest -notmatch '^(?<hash>[0-9A-Fa-f]{64})\s{2}(?<name>.+)$') -or
    ($Matches.name -ne [IO.Path]::GetFileName($BackupPath))) {
    throw 'The SHA-256 manifest format or archive name is invalid.'
  }
  $expectedHash = $Matches.hash.ToUpperInvariant()
  $actualHash = (Get-FileHash -LiteralPath $BackupPath -Algorithm SHA256).Hash.ToUpperInvariant()
  if ($actualHash -ne $expectedHash) {
    throw 'The encrypted archive does not match its SHA-256 manifest.'
  }

  $plainPath = Join-Path $StagingPath ('verify-{0}.dump.partial' -f [Guid]::NewGuid().ToString('N'))
  & $age --decrypt --identity $IdentityPath --output $plainPath $BackupPath *> $null
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $plainPath -PathType Leaf)) {
    throw 'The encrypted archive could not be decrypted with the configured identity.'
  }
  if ((Get-Item -LiteralPath $plainPath).Length -le 0) {
    throw 'The decrypted archive is empty.'
  }
  & $pgRestore --list $plainPath *> $null
  if ($LASTEXITCODE -ne 0) {
    throw 'The decrypted PostgreSQL archive table of contents is unreadable.'
  }

  if ($DownloadedFromOneDriveWeb) {
    $cloudSyncStatus = 'Operator-provided web download verified locally; OneDrive origin and sync state are not independently verified'
  } else {
    $cloudSyncStatus = 'Not verified; confirm the cloud copy separately in OneDrive'
  }
  $verificationResult = [PSCustomObject]@{
    Status = 'LOCAL_ARCHIVE_VERIFIED; ONEDRIVE_SYNC_NOT_VERIFIED'
    Artifact = [IO.Path]::GetFileName($BackupPath)
    SHA256 = $actualHash
    PgRestoreVersion = $pgRestoreVersion
    AgeVersion = $ageVersion
    CloudSync = $cloudSyncStatus
  }
} catch {
  throw 'Backup verification failed. No database or key details were written to output.'
} finally {
  $plaintextCleanupFailed = $false
  try {
    if ($plainPath) {
      Remove-HsehubPlaintextFile -Path $plainPath -SettingName 'Decrypted verification archive'
    }
  } catch {
    $plaintextCleanupFailed = $true
  }
  if ($plaintextCleanupFailed) {
    throw 'Backup verification failed because plaintext cleanup could not be verified. Plaintext may remain in staging.'
  }
}

if ($verificationResult) { $verificationResult }
