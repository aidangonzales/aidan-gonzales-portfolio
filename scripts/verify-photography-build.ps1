param(
    [string]$AppDir = "C:\Personal-Projects\personal-portfolio-website\.next\server\app",
    [string]$PhotoRoot = "C:\Personal-Projects\personal-portfolio-website\public\photography"
)

$expected = @{
    nocturne = 75
    relic    = 39
    grit     = 37
    us       = 35
    idyll    = 27
}

$allOk = $true

foreach ($album in ($expected.Keys | Sort-Object)) {
    $htmlPath = Join-Path $AppDir "photography\$album.html"
    if (-not (Test-Path $htmlPath)) {
        Write-Host "MISSING HTML: $album"
        $allOk = $false
        continue
    }

    $html = Get-Content $htmlPath -Raw

    # Count distinct photo filenames referenced for this album. Next rewrites
    # src through /_next/image?url=..., so match the encoded path too.
    $matches = [regex]::Matches($html, "photography(?:%2F|/)$album(?:%2F|/)(DSC\d+)\.jpg")
    $distinct = ($matches | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)

    $onDisk = (Get-ChildItem (Join-Path $PhotoRoot $album) -Filter *.jpg).Count

    $noindex = $html -match 'name="robots"[^>]*content="[^"]*noindex'

    $status = if ($distinct.Count -eq $expected[$album] -and $onDisk -eq $expected[$album] -and $noindex) { "OK" } else { "CHECK" }
    if ($status -ne "OK") { $allOk = $false }

    Write-Host ("{0,-9} expected={1,-3} inHtml={2,-3} onDisk={3,-3} noindex={4,-5} {5}" -f `
        $album, $expected[$album], $distinct.Count, $onDisk, $noindex, $status)
}

# The index page should link to all five albums.
$indexHtml = Get-Content (Join-Path $AppDir "photography.html") -Raw
$linked = ($expected.Keys | Where-Object { $indexHtml -match "/photography/$_" }).Count
Write-Host "index page links to $linked of 5 albums"
if ($linked -ne 5) { $allOk = $false }

$indexNoindex = $indexHtml -match 'name="robots"[^>]*content="[^"]*noindex'
Write-Host "index noindex: $indexNoindex"
if (-not $indexNoindex) { $allOk = $false }

# The portfolio home page must not reference photography at all.
$homeHtml = Get-Content (Join-Path $AppDir "index.html") -Raw
$homeMentions = ([regex]::Matches($homeHtml, "photography")).Count
Write-Host "home page references to 'photography': $homeMentions"
if ($homeMentions -ne 0) { $allOk = $false }

# Home page should still render its own chrome (header nav + footer).
$hasHeader = $homeHtml -match "Aidan Gonzales"
Write-Host "home page still renders header/footer content: $hasHeader"
if (-not $hasHeader) { $allOk = $false }

# Album pages must not include the site header nav.
$nocturne = Get-Content (Join-Path $AppDir "photography\nocturne.html") -Raw
$hasSiteNav = $nocturne -match "Toggle navigation menu"
Write-Host "album page includes site nav (should be False): $hasSiteNav"
if ($hasSiteNav) { $allOk = $false }

Write-Host ""
if ($allOk) { Write-Host "ALL CHECKS PASSED" } else { Write-Host "SOME CHECKS FAILED" }
