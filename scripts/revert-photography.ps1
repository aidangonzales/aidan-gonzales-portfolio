<#
.SYNOPSIS
    Put the photography section back exactly as a snapshot found it.

.DESCRIPTION
    Restores every file captured by scripts\snapshot-photography.ps1. The two
    photography directories are replaced wholesale — deleted, then copied back —
    which is what removes components added after the snapshot was taken. The
    shared files are overwritten in place and never deleted, because the portfolio
    side of the site depends on some of them.

    Nothing outside the photography section is touched. The portfolio routes,
    components and data are not in the snapshot and are never written to.

    Defaults to the newest snapshot. Pass -WhatIf first if you want to see the
    plan without changing anything.

.PARAMETER Snapshot
    Folder name inside .backups, e.g. photography-20260805-134500-pre-review.
    Defaults to the newest photography-* snapshot.

.PARAMETER List
    Print the available snapshots and exit.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\revert-photography.ps1 -List
    powershell -ExecutionPolicy Bypass -File scripts\revert-photography.ps1 -WhatIf
    powershell -ExecutionPolicy Bypass -File scripts\revert-photography.ps1
#>

[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$Snapshot,
    [switch]$List,
    [string]$Root
)

$ErrorActionPreference = "Stop"

if (-not $Root) {
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $Root = Split-Path -Parent $scriptDir
}

. (Join-Path (Join-Path $Root "scripts") "photography-files.ps1")

$backupRoot = Join-Path $Root ".backups"

if (-not (Test-Path $backupRoot)) {
    Write-Error "No .backups folder at $backupRoot - nothing to restore from."
    exit 1
}

$snapshots = Get-ChildItem $backupRoot -Directory -Filter "photography-*" |
    Sort-Object Name -Descending

if ($snapshots.Count -eq 0) {
    Write-Error "No photography-* snapshot found in $backupRoot."
    exit 1
}

if ($List) {
    Write-Host "Snapshots, newest first:"
    $snapshots | ForEach-Object {
        $count = 0
        $manifest = Join-Path $_.FullName "MANIFEST.txt"
        if (Test-Path $manifest) { $count = (Get-Content $manifest).Count }
        Write-Host ("  {0}   ({1} files, {2})" -f $_.Name, $count, $_.CreationTime)
    }
    exit 0
}

if (-not $Snapshot) { $Snapshot = $snapshots[0].Name }

$snapshotDir = Join-Path $backupRoot $Snapshot
if (-not (Test-Path $snapshotDir)) {
    Write-Error "Snapshot not found: $snapshotDir. Run with -List to see what exists."
    exit 1
}

Write-Host "Restoring photography section from $snapshotDir"
Write-Host ""

foreach ($dir in $PhotographyDirectories) {
    $from = Join-Path $snapshotDir $dir
    $to = Join-Path $Root $dir

    if (-not (Test-Path $from)) {
        Write-Host "  skip (not in snapshot): $dir"
        continue
    }

    if ($PSCmdlet.ShouldProcess($to, "replace directory from snapshot")) {
        if (Test-Path $to) { Remove-Item $to -Recurse -Force }
        New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
        Copy-Item $from $to -Recurse -Force
        Write-Host "  restored directory: $dir"
    }
}

foreach ($file in $PhotographyFiles) {
    $from = Join-Path $snapshotDir $file
    $to = Join-Path $Root $file

    if (-not (Test-Path $from)) {
        Write-Host "  skip (not in snapshot): $file"
        continue
    }

    if ($PSCmdlet.ShouldProcess($to, "overwrite file from snapshot")) {
        New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
        Copy-Item $from $to -Force
        Write-Host "  restored file: $file"
    }
}

Write-Host ""
Write-Host "Done. The snapshot folder and these scripts are left in place."
Write-Host "Clear the stale prerender before checking the result:"
Write-Host "  Remove-Item .next -Recurse -Force; npm run build"
