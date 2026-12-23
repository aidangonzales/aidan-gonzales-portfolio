# Builds labeled contact sheets from the preview images so a large photo set can be
# reviewed in bulk. Reads ONLY from the preview folder; never touches originals.
#
# Each sheet is a 4x3 grid of cells. Every cell letterboxes the photo (so the full
# frame and its orientation stay visible) and prints the photo's global index.
# The index -> filename mapping is written to a CSV so classifications can be
# recorded against stable identifiers.

param(
    [string]$PreviewDir = "C:\Users\17372\Pictures\a6700 Photos\_preview",
    [string]$OutDir = "C:\Users\17372\Pictures\a6700 Photos\_sheets",
    [int]$Cols = 4,
    [int]$Rows = 3,
    [int]$CellW = 480,
    [int]$CellH = 320,
    [int]$LabelH = 26
)

Add-Type -AssemblyName System.Drawing

if (Test-Path $OutDir) {
    Remove-Item -Path (Join-Path $OutDir "*") -Force -ErrorAction SilentlyContinue
}
else {
    New-Item -ItemType Directory -Path $OutDir | Out-Null
}

$files = Get-ChildItem -Path $PreviewDir -File |
    Where-Object { $_.Extension -match '^\.jpe?g$' } |
    Sort-Object Name

Write-Host "PHOTOS:$($files.Count)"

$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq "image/jpeg" }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
    [System.Drawing.Imaging.Encoder]::Quality, [int64]82)

$perSheet = $Cols * $Rows
$sheetCount = [Math]::Ceiling($files.Count / $perSheet)

$cellTotalH = $CellH + $LabelH
$sheetW = $Cols * $CellW
$sheetH = $Rows * $cellTotalH

$labelFont = New-Object System.Drawing.Font("Consolas", 13, [System.Drawing.FontStyle]::Bold)
$labelBrush = [System.Drawing.Brushes]::White
$stripBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(20, 20, 24))
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(48, 48, 54))

# CSV mapping index -> filename
$mapPath = Join-Path $OutDir "index-map.csv"
"index,filename,sheet" | Out-File -FilePath $mapPath -Encoding utf8

for ($s = 0; $s -lt $sheetCount; $s++) {
    $sheet = New-Object System.Drawing.Bitmap($sheetW, $sheetH)
    $g = [System.Drawing.Graphics]::FromImage($sheet)
    $g.Clear([System.Drawing.Color]::FromArgb(12, 12, 14))
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    for ($i = 0; $i -lt $perSheet; $i++) {
        $globalIdx = $s * $perSheet + $i
        if ($globalIdx -ge $files.Count) { break }

        $file = $files[$globalIdx]
        $displayIdx = $globalIdx + 1

        $col = $i % $Cols
        $row = [Math]::Floor($i / $Cols)
        $cellX = $col * $CellW
        $cellY = $row * $cellTotalH

        # Cell background (so letterbox bars are visible/neutral)
        $g.FillRectangle($bgBrush, $cellX, $cellY, $CellW, $CellH)

        try {
            $stream = [System.IO.File]::Open($file.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
            $img = [System.Drawing.Image]::FromStream($stream)

            # Fit (letterbox) into the cell, preserving aspect ratio.
            $scale = [Math]::Min($CellW / $img.Width, $CellH / $img.Height)
            $drawW = [int]($img.Width * $scale)
            $drawH = [int]($img.Height * $scale)
            $drawX = $cellX + [int](($CellW - $drawW) / 2)
            $drawY = $cellY + [int](($CellH - $drawH) / 2)

            $g.DrawImage($img, $drawX, $drawY, $drawW, $drawH)

            $img.Dispose()
            $stream.Close()
        }
        catch {
            Write-Warning "Failed to draw $($file.Name): $_"
        }

        # Label strip with the global index + short filename
        $g.FillRectangle($stripBrush, $cellX, $cellY + $CellH, $CellW, $LabelH)
        $shortName = $file.BaseName
        $g.DrawString("[$displayIdx] $shortName", $labelFont, $labelBrush, ($cellX + 6), ($cellY + $CellH + 4))

        "$displayIdx,$($file.Name),$($s + 1)" | Out-File -FilePath $mapPath -Append -Encoding utf8
    }

    $sheetPath = Join-Path $OutDir ("sheet-{0:D2}.jpg" -f ($s + 1))
    $sheet.Save($sheetPath, $encoder, $encParams)

    $g.Dispose()
    $sheet.Dispose()
}

Write-Host "SHEETS:$sheetCount"
Write-Host "OUT:$OutDir"
