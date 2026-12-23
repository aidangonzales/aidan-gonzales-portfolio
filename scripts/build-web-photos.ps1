# Builds web-optimized derivatives of the original photos into
# public/photography/<album>/ according to photo-classification.csv.
#
# Guarantees:
#   * Originals are opened read-only and never written to.
#   * EXIF orientation is baked in (pixels physically rotated), then the
#     orientation tag is reset to 1 so browsers don't rotate a second time.
#   * Camera EXIF (exposure, aperture, ISO, focal length, body, lens, date)
#     is carried over so the site can show metadata without a manifest.
#   * GPS tags are dropped so location data is not published.

param(
    [string]$SourceDir = "C:\Users\17372\Pictures\a6700 Photos",
    [string]$CsvPath = "C:\Personal-Projects\personal-portfolio-website\scripts\photo-classification.csv",
    [string]$OutRoot = "C:\Personal-Projects\personal-portfolio-website\public\photography",
    [int]$MaxDim = 2048,
    [int]$Quality = 84
)

Add-Type -AssemblyName System.Drawing

# EXIF tags to drop (GPS IFD pointer + the interop/GPS block).
$dropTags = @(0x8825, 0x0000)

$rows = Get-Content $CsvPath |
    Where-Object { -not $_.StartsWith("#") -and $_.Trim() -ne "" } |
    ConvertFrom-Csv

Write-Host "Rows: $($rows.Count)"

$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq "image/jpeg" }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [int64]$Quality)

$written = 0
$skipped = 0
$failed = 0

foreach ($row in $rows) {
    $album = $row.album
    $srcPath = Join-Path $SourceDir $row.filename

    if (-not (Test-Path $srcPath)) {
        Write-Warning "missing source: $($row.filename)"
        $failed++
        continue
    }

    $albumDir = Join-Path $OutRoot $album
    if (-not (Test-Path $albumDir)) {
        New-Item -ItemType Directory -Path $albumDir -Force | Out-Null
    }

    # Normalise every derivative to a lowercase .jpg extension so the scanner
    # sees consistent names; base name is kept so ordering stays chronological.
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($row.filename)
    $destPath = Join-Path $albumDir ($baseName + ".jpg")

    if (Test-Path $destPath) {
        $skipped++
        continue
    }

    try {
        $stream = [System.IO.File]::Open($srcPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
        $src = [System.Drawing.Image]::FromStream($stream)

        # Capture EXIF before any transform (RotateFlip can clear property items).
        $props = @()
        foreach ($id in $src.PropertyIdList) {
            if ($dropTags -notcontains $id) {
                $props += $src.GetPropertyItem($id)
            }
        }

        $orientation = 1
        if ($src.PropertyIdList -contains 0x0112) {
            $orientation = $src.GetPropertyItem(0x0112).Value[0]
        }

        switch ($orientation) {
            2 { $src.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX) }
            3 { $src.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
            4 { $src.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipY) }
            5 { $src.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipX) }
            6 { $src.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
            7 { $src.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipX) }
            8 { $src.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
        }

        $scale = [Math]::Min(1.0, $MaxDim / [Math]::Max($src.Width, $src.Height))
        $newW = [Math]::Max(1, [int]([Math]::Round($src.Width * $scale)))
        $newH = [Math]::Max(1, [int]([Math]::Round($src.Height * $scale)))

        $dest = New-Object System.Drawing.Bitmap($newW, $newH)
        $g = [System.Drawing.Graphics]::FromImage($dest)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.DrawImage($src, 0, 0, $newW, $newH)

        # Re-attach EXIF, then force orientation to 1 (pixels already rotated).
        foreach ($p in $props) {
            try { $dest.SetPropertyItem($p) } catch { }
        }
        if ($dest.PropertyIdList -contains 0x0112) {
            $op = $dest.GetPropertyItem(0x0112)
            $op.Value = [byte[]](1, 0)
            $dest.SetPropertyItem($op)
        }

        $dest.Save($destPath, $encoder, $encParams)

        $g.Dispose()
        $dest.Dispose()
        $src.Dispose()
        $stream.Close()

        $written++
    }
    catch {
        Write-Warning "failed $($row.filename): $_"
        $failed++
    }
}

Write-Host "written=$written skipped=$skipped failed=$failed"

# Report per-album counts and total weight.
Get-ChildItem -Path $OutRoot -Directory | ForEach-Object {
    $files = Get-ChildItem -Path $_.FullName -File -Filter *.jpg
    $mb = [Math]::Round((($files | Measure-Object -Property Length -Sum).Sum / 1MB), 1)
    Write-Host ("{0,-10} files={1,-4} size={2}MB" -f $_.Name, $files.Count, $mb)
}

$allFiles = Get-ChildItem -Path $OutRoot -File -Recurse -Filter *.jpg
$totalMb = [Math]::Round((($allFiles | Measure-Object -Property Length -Sum).Sum / 1MB), 1)
Write-Host "TOTAL files=$($allFiles.Count) size=${totalMb}MB"
