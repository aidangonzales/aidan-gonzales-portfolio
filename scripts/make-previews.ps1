# Creates downscaled JPEG previews for AI-assisted review.
# Reads originals from the source folder ONLY (never writes there).
# Writes resized copies into a new "_preview" subfolder.

param(
    [string]$SourceDir = "C:\Users\17372\Pictures\a6700 Photos",
    [string]$OutDir = "C:\Users\17372\Pictures\a6700 Photos\_preview",
    [int]$MaxDim = 1600,
    [int]$Quality = 80
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $OutDir)) {
    New-Item -ItemType Directory -Path $OutDir | Out-Null
}

$files = Get-ChildItem -Path $SourceDir -File |
    Where-Object { $_.Extension -match '^\.jpe?g$' }

Write-Host "Found $($files.Count) source images in $SourceDir"

$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq "image/jpeg" }

$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [int64]$Quality)

$count = 0
foreach ($file in $files) {
    $destPath = Join-Path $OutDir $file.Name

    if (Test-Path $destPath) {
        continue
    }

    try {
        # Open read-only via stream so the source file handle/timestamps are untouched.
        $stream = [System.IO.File]::Open($file.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
        $srcImage = [System.Drawing.Image]::FromStream($stream)

        # Apply EXIF orientation (tag 0x0112). System.Drawing does NOT do this
        # automatically, so portrait-shot frames would otherwise come out sideways.
        if ($srcImage.PropertyIdList -contains 0x0112) {
            $orientation = $srcImage.GetPropertyItem(0x0112).Value[0]
            switch ($orientation) {
                2 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX) }
                3 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
                4 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipY) }
                5 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipX) }
                6 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
                7 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipX) }
                8 { $srcImage.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
            }
        }

        $origW = $srcImage.Width
        $origH = $srcImage.Height
        $scale = [Math]::Min(1.0, $MaxDim / [Math]::Max($origW, $origH))
        $newW = [Math]::Max(1, [int]($origW * $scale))
        $newH = [Math]::Max(1, [int]($origH * $scale))

        $destImage = New-Object System.Drawing.Bitmap($newW, $newH)
        $graphics = [System.Drawing.Graphics]::FromImage($destImage)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.DrawImage($srcImage, 0, 0, $newW, $newH)

        $destImage.Save($destPath, $encoder, $encParams)

        $graphics.Dispose()
        $destImage.Dispose()
        $srcImage.Dispose()
        $stream.Close()

        $count++
    }
    catch {
        Write-Warning "Failed on $($file.Name): $_"
    }
}

Write-Host "Wrote $count preview images to $OutDir"
