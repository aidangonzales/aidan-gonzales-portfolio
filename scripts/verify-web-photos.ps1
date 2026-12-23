# Verifies the generated derivatives: physical orientation baked in,
# orientation tag normalised, camera EXIF retained, GPS removed.
# Also confirms the originals were not modified.

Add-Type -AssemblyName System.Drawing

$samples = @(
    @{ orig = "C:\Users\17372\Pictures\a6700 Photos\DSC00017.JPG"; web = "C:\Personal-Projects\personal-portfolio-website\public\photography\nocturne\DSC00017.jpg" },
    @{ orig = "C:\Users\17372\Pictures\a6700 Photos\DSC00175.JPG"; web = "C:\Personal-Projects\personal-portfolio-website\public\photography\grit\DSC00175.jpg" },
    @{ orig = "C:\Users\17372\Pictures\a6700 Photos\DSC09918.JPG"; web = "C:\Personal-Projects\personal-portfolio-website\public\photography\relic\DSC09918.jpg" }
)

function Get-Info([string]$path) {
    $stream = [System.IO.File]::Open($path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
    $img = [System.Drawing.Image]::FromStream($stream, $false, $false)

    $orientation = "none"
    if ($img.PropertyIdList -contains 0x0112) { $orientation = $img.GetPropertyItem(0x0112).Value[0] }

    $hasFNumber = $img.PropertyIdList -contains 0x829D
    $hasExposure = $img.PropertyIdList -contains 0x829A
    $hasIso = $img.PropertyIdList -contains 0x8827
    $hasModel = $img.PropertyIdList -contains 0x0110
    $hasGps = $img.PropertyIdList -contains 0x8825

    $result = [pscustomobject]@{
        W = $img.Width
        H = $img.Height
        Orientation = $orientation
        FNumber = $hasFNumber
        Exposure = $hasExposure
        Iso = $hasIso
        Model = $hasModel
        Gps = $hasGps
    }

    $img.Dispose()
    $stream.Close()
    return $result
}

foreach ($s in $samples) {
    $o = Get-Info $s.orig
    $w = Get-Info $s.web
    $name = Split-Path $s.orig -Leaf
    Write-Host "--- $name"
    Write-Host ("  original : {0}x{1} orient={2}" -f $o.W, $o.H, $o.Orientation)
    Write-Host ("  web      : {0}x{1} orient={2} fnum={3} exp={4} iso={5} model={6} gps={7}" -f `
        $w.W, $w.H, $w.Orientation, $w.FNumber, $w.Exposure, $w.Iso, $w.Model, $w.Gps)
    Write-Host ("  origLastWrite: {0}" -f (Get-Item $s.orig).LastWriteTime)
}

# Confirm no derivative anywhere retained a GPS block.
$gpsCount = 0
Get-ChildItem "C:\Personal-Projects\personal-portfolio-website\public\photography" -Recurse -Filter *.jpg | ForEach-Object {
    $st = [System.IO.File]::Open($_.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
    $im = [System.Drawing.Image]::FromStream($st, $false, $false)
    if ($im.PropertyIdList -contains 0x8825) { $gpsCount++ }
    $im.Dispose()
    $st.Close()
}
Write-Host "derivatives with GPS block: $gpsCount"
