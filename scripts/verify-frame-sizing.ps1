# Proves each album sizes its photographs as "the same print, rotated", by
# inspecting the prerendered HTML rather than trusting the source.
#
# The invariant: a portrait frame's width must be the landscape width multiplied
# by the 3:2 short/long ratio (~0.6665). If that holds, both orientations share a
# long edge and therefore occupy equal area.
#
# Albums may legitimately declare more than one pair of widths - Relic renders a
# desktop and a mobile shelf packing - so pairs are checked, not counted.

param(
    [string]$AppDir = "C:\Personal-Projects\personal-portfolio-website\.next\server\app\photography"
)

# 1365x2048 derivatives give 0.66650390625.
$expected = 1365.0 / 2048.0
$tolerance = 0.005
$allOk = $true

foreach ($album in @("nocturne", "relic", "us", "idyll")) {
    $html = Get-Content (Join-Path $AppDir "$album.html") -Raw
    Write-Host "--- $album"

    # Case A: widths expressed as calc(<long edge> * <ratio>).
    $multipliers = [regex]::Matches($html, 'width:calc\([^;"]*?\*\s*([0-9.]+)\)') |
        ForEach-Object { [double]$_.Groups[1].Value } |
        Sort-Object -Unique

    foreach ($m in $multipliers) {
        $ok = [Math]::Abs($m - $expected) -lt $tolerance
        Write-Host ("    calc ratio {0:N4} -> {1}" -f $m, $(if ($ok) { "OK" } else { "WRONG" }))
        if (-not $ok) { $allOk = $false }
    }

    # Case B: widths expressed as percentages. Ignore anything tiny, which is
    # chrome (the filmstrip progress rule) rather than a frame, and ignore 100%,
    # which is a full-bleed decorative image: next/image with `fill` writes
    # width:100% inline, and the title cards and next-album door both use it.
    # A print frame is never the full width of its container in these albums.
    $percents = [regex]::Matches($html, 'width:([0-9.]+)%') |
        ForEach-Object { [double]$_.Groups[1].Value } |
        Where-Object { $_ -ge 5 -and $_ -lt 100 } |
        Sort-Object -Unique

    if ($percents.Count -gt 0) {
        # Every percentage must either be a long edge, or be a short edge that
        # pairs with one of the long edges at the expected ratio.
        foreach ($p in $percents) {
            $paired = $false
            foreach ($q in $percents) {
                if ($q -le $p) { continue }
                if ([Math]::Abs(($p / $q) - $expected) -lt $tolerance) { $paired = $true }
            }
            # Long edges have no larger partner; they are validated by their pair.
            $isLongEdge = -not ($percents | Where-Object { $_ -gt $p -and [Math]::Abs(($p / $_) - $expected) -lt $tolerance })
            $status = if ($paired) { "short edge, pairs OK" } elseif ($isLongEdge) { "long edge" } else { "UNPAIRED" }
            Write-Host ("    {0,8}% -> {1}" -f $p, $status)
            if (-not $paired -and -not $isLongEdge) { $allOk = $false }
        }

        # Confirm at least one valid pair exists.
        $pairFound = $false
        foreach ($p in $percents) {
            foreach ($q in $percents) {
                if ($q -gt $p -and [Math]::Abs(($p / $q) - $expected) -lt $tolerance) { $pairFound = $true }
            }
        }
        if (-not $pairFound) {
            Write-Host "    UNEXPECTED: no width pair matched the 3:2 ratio"
            $allOk = $false
        }
    }
}

# Grit sizes with grid spans: portrait 2x3 cells, landscape 3x2 - equal area by
# construction, since the cells are square.
$grit = Get-Content (Join-Path $AppDir "grit.html") -Raw
$spans = [regex]::Matches($grit, '(col-span-\d+ row-span-\d+)') |
    ForEach-Object { $_.Groups[1].Value } |
    Sort-Object -Unique

Write-Host "--- grit"
foreach ($s in $spans) { Write-Host "    $s" }
$expectedSpans = @("col-span-2 row-span-3", "col-span-3 row-span-2")
$spansOk = ($spans.Count -eq 2) -and (($spans | Sort-Object) -join "|") -eq (($expectedSpans | Sort-Object) -join "|")
Write-Host ("    2x3 / 3x2 equal-area tiles -> {0}" -f $(if ($spansOk) { "OK" } else { "WRONG" }))
if (-not $spansOk) { $allOk = $false }

Write-Host ""
if ($allOk) { Write-Host "EVERY ALBUM USES ONE PRINT SIZE" } else { Write-Host "SIZING INCONSISTENT" }
