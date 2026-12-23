<#
.SYNOPSIS
    Take a timestamped snapshot of every file the photography section owns.

.DESCRIPTION
    Copies the photography route, its components, its data and its supporting
    libraries into .backups\photography-<yyyyMMdd-HHmmss>\, preserving relative
    paths, and writes a MANIFEST.txt listing everything captured.

    Nothing outside the photography section is read or written. This is the
    "before" half of the pair; scripts\revert-photography.ps1 is the "after".

    Two directories are captured wholesale rather than as a file list, so that a
    later restore can delete files that were *added* after the snapshot simply by
    replacing the directory.

.PARAMETER Label
    Optional suffix appended to the snapshot folder name, e.g. -Label "pre-review"
    produces photography-20260805-134500-pre-review.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\snapshot-photography.ps1
    powershell -ExecutionPolicy Bypass -File scripts\snapshot-photography.ps1 -Label pre-review
#>

[CmdletBinding()]
param(
    [string]$Label,
    [string]$Root
)

$ErrorActionPreference = "Stop"

if (-not $Root) {
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $Root = Split-Path -Parent $scriptDir
}

# Kept in one place so the snapshot and the revert can never drift apart.
. (Join-Path (Join-Path $Root "scripts") "photography-files.ps1")

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$name = if ($Label) { "photography-$stamp-$Label" } else { "photography-$stamp" }

$backupRoot = Join-Path $Root ".backups"
$snapshotDir = Join-Path $backupRoot $name

New-Item -ItemType Directory -Force -Path $snapshotDir | Out-Null

$captured = New-Object System.Collections.Generic.List[string]

foreach ($dir in $PhotographyDirectories) {
    $from = Join-Path $Root $dir
    if (-not (Test-Path $from)) {
        Write-Host "  skip (missing): $dir"
        continue
    }

    $to = Join-Path $snapshotDir $dir
    New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
    Copy-Item $from $to -Recurse -Force

    Get-ChildItem $from -Recurse -File | ForEach-Object {
        $captured.Add($_.FullName.Substring($Root.Length).TrimStart("\"))
    }
    Write-Host "  captured directory: $dir"
}

foreach ($file in $PhotographyFiles) {
    $from = Join-Path $Root $file
    if (-not (Test-Path $from)) {
        Write-Host "  skip (missing): $file"
        continue
    }

    $to = Join-Path $snapshotDir $file
    New-Item -ItemType Directory -Force -Path (Split-Path $to -Parent) | Out-Null
    Copy-Item $from $to -Force

    $captured.Add($file)
    Write-Host "  captured file: $file"
}

$manifest = Join-Path $snapshotDir "MANIFEST.txt"
$captured | Sort-Object | Set-Content -Path $manifest -Encoding UTF8

Set-Content -Path (Join-Path $backupRoot "LATEST.txt") -Value $name -Encoding UTF8

Write-Host ""
Write-Host "Snapshot: $snapshotDir"
Write-Host "Files:    $($captured.Count)"
Write-Host ""
Write-Host "Undo everything back to this point with:"
Write-Host "  powershell -ExecutionPolicy Bypass -File scripts\revert-photography.ps1 -Snapshot $name"
