# Proves the photography art direction actually reached the prerendered HTML,
# and proves it did not reach the portfolio.
#
# This checks presence of the treatments rather than how they look: that each
# album carries its own display face, its own atmosphere layers, its own motion
# signature and its own furniture, that the colophon values come from EXIF, and
# that none of it leaks onto the engineering portfolio pages.
#
# Run after: npm run build

param(
    [string]$AppDir = "C:\Personal-Projects\personal-portfolio-website\.next\server\app",
    [string]$StaticDir = "C:\Personal-Projects\personal-portfolio-website\.next\static\chunks"
)

$allOk = $true

function Test-Contains {
    param(
        [string]$Haystack,
        [string]$Pattern,
        [string]$Label,
        [switch]$Absent
    )

    $found = $Haystack -match [regex]::Escape($Pattern)
    $ok = if ($Absent) { -not $found } else { $found }
    $expected = if ($Absent) { "absent" } else { "present" }

    Write-Host ("    {0,-46} {1,-8} {2}" -f $Label, $expected, $(if ($ok) { "OK" } else { "FAIL" }))
    if (-not $ok) { $script:allOk = $false }
}

function Get-Html([string]$name) {
    $path = Join-Path $AppDir $name
    if (-not (Test-Path $path)) {
        Write-Host "MISSING HTML: $name"
        $script:allOk = $false
        return ""
    }
    return (Get-Content $path -Raw)
}

# ---------------------------------------------------------------- per album ---

$albums = @(
    @{
        slug   = "nocturne"
        face   = "ph-face-serif"
        motion = "settle"
        accent = "#8FA6C4"
        parts  = @("ph-torch", "ph-vignette", "ph-grain", "ph-stamp")
    },
    @{
        slug   = "relic"
        face   = "ph-face-didone"
        motion = "lift"
        accent = "#C79A55"
        # "thirty-nine" only: React splits adjacent text expressions with comment
        # nodes, so the rendered markup reads "thirty-nine<!-- --> objects".
        parts  = @("ph-spotlight", "ph-mat", "ph-shelf", "thirty-nine")
    },
    @{
        slug   = "grit"
        face   = "ph-face-poster"
        motion = "cut"
        accent = "#D5301C"
        parts  = @("ph-tile", "ph-stencil", "ph-marquee")
    },
    @{
        slug   = "us"
        face   = "ph-face-serif"
        motion = "pan"
        accent = "#E0A75C"
        parts  = @("ph-sprockets", "ph-edge-print", "ph-rebate", "ph-strip", "Start of roll")
    },
    @{
        slug   = "idyll"
        face   = "ph-face-garamond"
        motion = "leaf"
        accent = "#8A7A59"
        parts  = @("ph-paper", "ph-folio", "ph-dropcap", "twenty-seven")
    }
)

foreach ($album in $albums) {
    Write-Host ("--- {0}" -f $album.slug)
    $html = Get-Html ("photography\{0}.html" -f $album.slug)
    if (-not $html) { continue }

    Test-Contains $html "ph-root" "album root carries the token scope"
    Test-Contains $html $album.face "own display face"
    Test-Contains $html ("--ph-accent:" + $album.accent) "own accent token"
    Test-Contains $html ('data-motion="' + $album.motion + '"') "own motion signature"

    foreach ($part in $album.parts) {
        Test-Contains $html $part ("furniture: " + $part)
    }

    # Shared chrome that every album should have.
    Test-Contains $html "ph-progress" "scroll progress"
    Test-Contains $html "Read from the files" "colophon"
    Test-Contains $html "ph-reveal" "scroll reveals"

    # Reveals must ship hidden and be cancelled for no-JS visitors.
    Test-Contains $html 'data-in="false"' "reveals ship hidden"
    Test-Contains $html "<noscript>" "no-script fallback"

    # The colophon must be reporting real EXIF, not placeholders.
    if ($html -notmatch "ILCE-6700") {
        Write-Host "    colophon is missing the camera body read from EXIF        FAIL"
        $allOk = $false
    } else {
        Write-Host "    colophon reports the EXIF camera body                     OK"
    }

    # A clock time, which only exists because EXIF DateTimeOriginal is parsed.
    # Every album shows at least one, in the colophon's "Between" row; Nocturne
    # and Us print one per frame as well.
    $times = [regex]::Matches($html, "[0-2][0-9]:[0-5][0-9]").Count
    $timesOk = $times -gt 0
    Write-Host ("    EXIF clock times rendered: {0,-30} {1}" -f $times, $(if ($timesOk) { "OK" } else { "FAIL" }))
    if (-not $timesOk) { $allOk = $false }

    # Each album must name the album that follows it.
    $others = ($albums | Where-Object { $_.slug -ne $album.slug } | ForEach-Object { $_.slug })
    $linksOn = ($others | Where-Object { $html -match ("/photography/" + $_) }).Count
    $linksOk = $linksOn -ge 2
    Write-Host ("    links to other albums: {0,-34} {1}" -f $linksOn, $(if ($linksOk) { "OK" } else { "FAIL" }))
    if (-not $linksOk) { $allOk = $false }
}

# ----------------------------------------------------------------- the index ---

Write-Host "--- index"
$index = Get-Html "photography.html"

# The point of the index is five titles in five faces. All four faces must be on
# the page (Nocturne and Us share the serif).
foreach ($face in @("ph-face-serif", "ph-face-didone", "ph-face-poster", "ph-face-garamond")) {
    Test-Contains $index $face ("index sets a title in " + $face)
}
Test-Contains $index "ph-grain" "index carries grain"

# ------------------------------------------------------------------- the CSS ---

Write-Host "--- stylesheet"
$css = (Get-ChildItem $StaticDir -Filter *.css | ForEach-Object { Get-Content $_.FullName -Raw }) -join "`n"

foreach ($rule in @("ph-sprockets", "ph-mat", "ph-stencil", "ph-dropcap", "ph-shelf", "ph-torch", "ph-marquee", "ph-lightbox-in")) {
    Test-Contains $css $rule ("rule shipped: " + $rule)
}
Test-Contains $css "prefers-reduced-motion" "reduced-motion block shipped"

# Four display families, loaded only for this section.
foreach ($family in @("Instrument_Serif", "Bodoni_Moda", "Anton", "Cormorant_Garamond")) {
    Test-Contains $css $family ("font face shipped: " + $family)
}

# ------------------------------------------------- the portfolio is untouched ---
#
# The strongest available evidence: the photography rules are compiled into their
# own CSS chunk, because the stylesheet is imported by the photography layout
# rather than by globals.css. The portfolio pages must not link that chunk, must
# not carry any of the section's classes or tokens, and must not preload the
# display faces.

Write-Host "--- portfolio isolation"

$phChunk = Get-ChildItem $StaticDir -Filter *.css |
    Where-Object { (Get-Content $_.FullName -Raw) -match "ph-sprockets" } |
    Select-Object -First 1

if (-not $phChunk) {
    Write-Host "    could not identify the photography CSS chunk               FAIL"
    $allOk = $false
} else {
    Write-Host ("    photography rules isolated in {0}" -f $phChunk.Name)
}

$portfolioPages = @("index.html", "card.html")
$photographyPages = @("photography.html", "photography\nocturne.html")

function Count-Fonts([string]$html) {
    return ([regex]::Matches($html, "/_next/static/media/[a-z0-9]+\-s\.p\.[a-z0-9]+\.woff2") |
        ForEach-Object { $_.Value } | Sort-Object -Unique).Count
}

foreach ($name in $portfolioPages) {
    $page = Get-Html $name
    if (-not $page) { continue }

    Write-Host ("    [{0}]" -f $name)
    Test-Contains $page "ph-root" "      no album root class" -Absent
    Test-Contains $page "ph-face-" "      no photography display faces" -Absent
    Test-Contains $page "ph-grain" "      no photography atmosphere" -Absent
    Test-Contains $page "--ph-accent" "      no photography tokens" -Absent
    Test-Contains $page "photography" "      no photography references" -Absent

    if ($phChunk) {
        Test-Contains $page $phChunk.Name "      does not load the photography stylesheet" -Absent
    }

    # Geist Sans and Geist Mono, and nothing else.
    $fonts = Count-Fonts $page
    $fontsOk = $fonts -le 2
    Write-Host ("      font files preloaded: {0,-28} {1}" -f $fonts, $(if ($fontsOk) { "OK" } else { "FAIL" }))
    if (-not $fontsOk) { $allOk = $false }
}

foreach ($name in $photographyPages) {
    $page = Get-Html $name
    if (-not $page) { continue }

    Write-Host ("    [{0}]" -f $name)
    if ($phChunk) {
        Test-Contains $page $phChunk.Name "      loads the photography stylesheet"
    }

    # The section's own display faces are on top of the two site faces.
    $fonts = Count-Fonts $page
    $fontsOk = $fonts -gt 2
    Write-Host ("      font files preloaded: {0,-28} {1}" -f $fonts, $(if ($fontsOk) { "OK" } else { "FAIL" }))
    if (-not $fontsOk) { $allOk = $false }
}

Write-Host ""
if ($allOk) {
    Write-Host "PHOTOGRAPHY ART DIRECTION VERIFIED"
} else {
    Write-Host "SOME DESIGN CHECKS FAILED"
    exit 1
}
