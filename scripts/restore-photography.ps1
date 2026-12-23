<#
.SYNOPSIS
    Undo the photography art-direction pass.

.DESCRIPTION
    Restores every file the redesign touched from a timestamped snapshot taken
    in .backups/ before any edits were made, and deletes files the redesign
    added. Nothing outside the photography section is touched: the portfolio
    routes, components and data are not part of the snapshot and are never
    written to.

    The two directories below are restored wholesale (deleted, then copied back)
    because the redesign adds new files inside them. Individual files are
    overwritten in place.

.PARAMETER Snapshot
    Folder name inside .backups, e.g. photography-20260804-230535.
    Defaults to the newest snapshot.

.PARAMETER WhatIf
    Print what would happen without changing anything.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\restore-photography.ps1 -WhatIf
    powershell -ExecutionPolicy Bypass -File scripts\restore-photography.ps1
#>

[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$Snapshot,
    [string]$Root
)

if (-not $Root) {
    # $PSScriptRoot is not reliably populated inside a param default, so the
    # repository root is resolved here instead.
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $Root = Split-Path -Parent $scriptDir
}

$backupRoot = Join-Path $Root ".backups"

if (-not (Test-Path $backupRoot)) {
    Write-Error "No .backups folder at $backupRoot - nothing to restore from."
    exit 1
}

if (-not $Snapshot) {
    $latest = Get-ChildItem $backupRoot -Directory -Filter "photography-*" |
        Sort-Object Name -Descending |
        Select-Object -First 1
    if (-not $latest) {
        Write-Error "No photography-* snapshot found in $backupRoot."
        exit 1
    }
    $Snapshot = $latest.Name
}

$snapshotDir = Join-Path $backupRoot $Snapshot
if (-not (Test-Path $snapshotDir)) {
    Write-Error "Snapshot not found: $snapshotDir"
    exit 1
}

Write-Host "Restoring from $snapshotDir"
Write-Host ""

# Directories replaced wholesale, so files added by the redesign disappear.
$directories = @(
    "src\app\photography",
    "src\components\photography"
)

# Single files overwritten in place.
$files = @(
    "src\data\photography.ts",
    "src\lib\photography.ts",
    "src\lib\frame.ts",
    "src\lib\jpeg.ts",
    "src\app\globals.css",
    "next.config.ts",
    "scripts\verify-frame-sizing.ps1",
    ".gitignore"
)

# Files the redesign added outside those directories, which have nothing to
# restore to and are simply removed.
$added = @(
    "scripts\verify-photography-design.ps1"
)

foreach ($dir in $directories) {
    $from = Join-Path $snapshotDir $dir
    $to = Join-Path $Root $dir

    if (-not (Test-Path $from)) {
        Write-Host "  skip (not in snapshot): $dir"
        continue
    }

    if ($PSCmdlet.ShouldProcess($to, "replace directory from snapshot")) {
        if (Test-Path $to) { Remove-Item $to -Recurse -Force }
        Copy-Item $from $to -Recurse -Force
    }
    Write-Host "  restored directory: $dir"
}

foreach ($file in $files) {
    $from = Join-Path $snapshotDir $file
    $to = Join-Path $Root $file

    if (-not (Test-Path $from)) {
        Write-Host "  skip (not in snapshot): $file"
        continue
    }

    if ($PSCmdlet.ShouldProcess($to, "overwrite file from snapshot")) {
        $parent = Split-Path $to -Parent
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
        Copy-Item $from $to -Force
    }
    Write-Host "  restored file: $file"
}

foreach ($file in $added) {
    $target = Join-Path $Root $file
    if (-not (Test-Path $target)) {
        Write-Host "  already gone: $file"
        continue
    }
    if ($PSCmdlet.ShouldProcess($target, "delete file added by the redesign")) {
        Remove-Item $target -Force
    }
    Write-Host "  removed added file: $file"
}

Write-Host ""
Write-Host "Left in place on purpose: this script, and the .backups folder."
Write-Host "Delete both by hand once you are happy with the result either way."

Write-Host ""
Write-Host "Done. Delete .next and rebuild so no stale prerender is served:"
Write-Host "  Remove-Item .next -Recurse -Force; npm run build"
