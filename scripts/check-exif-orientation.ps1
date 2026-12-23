# Reads the EXIF Orientation tag (0x0112) from each original JPEG, read-only.
# Orientation 1 = normal landscape, 6 = rotate 90 CW, 8 = rotate 270 CW, 3 = 180.
# Used to determine whether "tilted" previews are genuine composition or an
# artifact of ignoring EXIF orientation during resizing.

param(
    [string]$SourceDir = "C:\Users\17372\Pictures\a6700 Photos"
)

Add-Type -AssemblyName System.Drawing

$files = Get-ChildItem -Path $SourceDir -File |
    Where-Object { $_.Extension -match '^\.jpe?g$' } |
    Sort-Object Name

$counts = @{}

foreach ($file in $files) {
    $orientation = 1
    try {
        $stream = [System.IO.File]::Open($file.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
        $img = [System.Drawing.Image]::FromStream($stream, $false, $false)

        if ($img.PropertyIdList -contains 0x0112) {
            $prop = $img.GetPropertyItem(0x0112)
            $orientation = $prop.Value[0]
        }

        $w = $img.Width
        $h = $img.Height

        $img.Dispose()
        $stream.Close()

        Write-Output "$($file.Name),$orientation,$w,$h"
    }
    catch {
        Write-Output "$($file.Name),ERROR,0,0"
    }

    if ($counts.ContainsKey($orientation)) { $counts[$orientation]++ } else { $counts[$orientation] = 1 }
}

Write-Host "---SUMMARY---"
foreach ($key in ($counts.Keys | Sort-Object)) {
    Write-Host "orientation=$key count=$($counts[$key])"
}
