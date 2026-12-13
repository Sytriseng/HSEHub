#requires -Version 5.1
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$OneDriveRoot,
  [Parameter(Mandatory = $true)][string]$IdentityPath,
  [Parameter(Mandatory = $true)][string]$RecipientsPath,
  [Parameter(Mandatory = $true)][string]$AgeKeygenPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'Hsehub.Backup.Common.psm1') -Force

$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))

try {
  $OneDriveRoot = Get-HsehubFullPath -Path $OneDriveRoot -SettingName 'OneDrive root'
  if (-not (Test-Path -LiteralPath $OneDriveRoot -PathType Container)) {
    throw 'The configured OneDrive root is unavailable.'
  }
  $IdentityPath = Get-HsehubFullPath -Path $IdentityPath -SettingName 'Age identity file'
  $RecipientsPath = Get-HsehubFullPath -Path $RecipientsPath -SettingName 'Age recipient file'
  if (-not (Test-Path -LiteralPath $IdentityPath -PathType Leaf) -or
    -not (Test-Path -LiteralPath $RecipientsPath -PathType Leaf)) {
    throw 'The configured age identity or recipient file is unavailable.'
  }

  $sensitiveRoots = @($repositoryRoot, $OneDriveRoot, $env:OneDrive)
  foreach ($path in @($IdentityPath, $RecipientsPath)) {
    Assert-HsehubPathOutside -Path $path -Roots $sensitiveRoots -SettingName 'Age key file'
    Assert-HsehubNoReparsePoints -Path $path -SettingName 'Age key file'
  }

  $ageKeygen = Resolve-HsehubExecutable -Path $AgeKeygenPath -SettingName 'Age key-generation utility'
  $derivedOutput = & $ageKeygen -y $IdentityPath 2>$null
  if ($LASTEXITCODE -ne 0) {
    throw 'The configured age identity could not be checked.'
  }

  $derivedRecipients = @(
    foreach ($line in $derivedOutput) {
      if ([string]$line -match '^\s*(age1[0-9a-z]+)\s*$') { $Matches[1] }
    }
  )
  if ($derivedRecipients.Count -ne 1) {
    throw 'The configured age identity did not yield one supported public recipient.'
  }

  $configuredRecipients = @(
    foreach ($line in Get-Content -LiteralPath $RecipientsPath -ErrorAction Stop) {
      if ([string]$line -match '^\s*(age1[0-9a-z]+)\s*(?:#.*)?$') { $Matches[1] }
    }
  )
  if ($configuredRecipients.Count -eq 0 -or
    -not ($configuredRecipients -contains $derivedRecipients[0])) {
    throw 'The configured private identity does not match a recipient in the public recipient file.'
  }

  [PSCustomObject]@{
    Status = 'AGE_KEY_PAIR_MATCH'
    ConfiguredRecipientCount = $configuredRecipients.Count
    PrivateIdentityDisplayed = $false
  }
} catch {
  throw 'Age key-pair preflight failed. No private identity or key material was written to output.'
}
