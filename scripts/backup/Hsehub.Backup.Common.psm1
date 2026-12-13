Set-StrictMode -Version Latest

function Get-HsehubFullPath {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$SettingName
  )

  if ([string]::IsNullOrWhiteSpace($Path)) {
    throw "$SettingName is required."
  }
  try {
    return [IO.Path]::GetFullPath($Path.Trim())
  } catch {
    throw "$SettingName is not a valid path."
  }
}

function Test-HsehubPathWithin {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Root
  )

  $fullPath = [IO.Path]::GetFullPath($Path).TrimEnd('\', '/')
  $fullRoot = [IO.Path]::GetFullPath($Root).TrimEnd('\', '/')
  if ($fullPath.Equals($fullRoot, [StringComparison]::OrdinalIgnoreCase)) {
    return $true
  }
  $rootPrefix = $fullRoot + [IO.Path]::DirectorySeparatorChar
  return $fullPath.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)
}

function Assert-HsehubNoReparsePoints {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$SettingName
  )

  $currentPath = [IO.Path]::GetFullPath($Path)
  while (-not [string]::IsNullOrWhiteSpace($currentPath)) {
    if (Test-Path -LiteralPath $currentPath) {
      $item = Get-Item -LiteralPath $currentPath -Force -ErrorAction Stop
      if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "$SettingName must not pass through a symbolic link, junction, or other reparse point."
      }
    }
    $parent = [IO.Directory]::GetParent($currentPath)
    if ($null -eq $parent) {
      break
    }
    $currentPath = $parent.FullName
  }
}

function Remove-HsehubPlaintextFile {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$SettingName
  )

  if ([string]::IsNullOrWhiteSpace($Path)) {
    return
  }
  try {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
  } catch {
    if ($_.CategoryInfo.Category -eq 'ObjectNotFound' -or
      $_.Exception -is [IO.FileNotFoundException] -or
      $_.Exception -is [IO.DirectoryNotFoundException]) {
      return
    }
    throw "$SettingName cleanup status could not be checked."
  }
  if ($item.PSIsContainer) {
    throw "$SettingName cleanup refused because the path is not a file."
  }
  try {
    Remove-Item -LiteralPath $Path -Force -ErrorAction Stop
  } catch {
    throw "$SettingName cleanup failed; plaintext may remain."
  }
  try {
    Get-Item -LiteralPath $Path -Force -ErrorAction Stop | Out-Null
  } catch {
    if ($_.CategoryInfo.Category -eq 'ObjectNotFound' -or
      $_.Exception -is [IO.FileNotFoundException] -or
      $_.Exception -is [IO.DirectoryNotFoundException]) {
      return
    }
    throw "$SettingName cleanup could not be verified; plaintext may remain."
  }
  throw "$SettingName cleanup could not be verified; plaintext may remain."
}

function Assert-HsehubPathOutside {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string[]]$Roots,
    [Parameter(Mandatory = $true)][string]$SettingName
  )

  foreach ($root in $Roots) {
    if (-not [string]::IsNullOrWhiteSpace($root) -and (Test-HsehubPathWithin -Path $Path -Root $root)) {
      throw "$SettingName must be outside the repository and OneDrive backup folder."
    }
  }
}

function Assert-HsehubBitLockerVolume {
  param([Parameter(Mandatory = $true)][string]$DirectoryPath)

  $command = Get-Command Get-BitLockerVolume -ErrorAction SilentlyContinue
  if (-not $command) {
    throw 'BitLocker status cannot be verified; refusing to stage plaintext.'
  }
  $volumeRoot = [IO.Path]::GetPathRoot([IO.Path]::GetFullPath($DirectoryPath))
  try {
    $volume = Get-BitLockerVolume -MountPoint $volumeRoot -ErrorAction Stop
  } catch {
    throw 'Could not verify BitLocker protection for the staging volume.'
  }
  if ($volume.VolumeStatus.ToString() -ne 'FullyEncrypted' -or $volume.ProtectionStatus.ToString() -ne 'On') {
    throw 'The local staging volume must be fully encrypted with BitLocker protection enabled.'
  }
}

function Resolve-HsehubExecutable {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$SettingName
  )

  $fullPath = Get-HsehubFullPath -Path $Path -SettingName $SettingName
  if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
    throw "$SettingName must point to an installed executable."
  }
  return $fullPath
}

function Get-HsehubPostgresVersion {
  param(
    [Parameter(Mandatory = $true)][string]$Executable,
    [Parameter(Mandatory = $true)][string]$ToolName
  )

  $output = & $Executable --version 2>$null
  if ($LASTEXITCODE -ne 0) {
    throw "$ToolName version check failed."
  }
  $versionText = ($output | Out-String).Trim()
  if ($versionText -notmatch '\b17\.\d+') {
    throw "$ToolName must be a PostgreSQL 17.x client."
  }
  return $versionText
}

function Write-HsehubBackupLog {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Event,
    [hashtable]$Details = @{}
  )

  $entry = [ordered]@{
    timestampUtc = [DateTime]::UtcNow.ToString('o')
    event = $Event
  }
  foreach ($key in $Details.Keys) {
    $entry[$key] = $Details[$key]
  }
  ($entry | ConvertTo-Json -Compress -Depth 4) |
    Add-Content -LiteralPath $Path -Encoding UTF8 -ErrorAction Stop
}

Export-ModuleMember -Function @(
  'Get-HsehubFullPath',
  'Test-HsehubPathWithin',
  'Assert-HsehubNoReparsePoints',
  'Remove-HsehubPlaintextFile',
  'Assert-HsehubPathOutside',
  'Assert-HsehubBitLockerVolume',
  'Resolve-HsehubExecutable',
  'Get-HsehubPostgresVersion',
  'Write-HsehubBackupLog'
)
