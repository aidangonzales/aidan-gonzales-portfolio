# Reports the portrait/landscape mix per album, and simulates the Idyll spread
# grouping rule (consecutive portraits pair; anything else is a plate) so the
# resulting rhythm can be checked without opening a browser.

Add-Type -AssemblyName System.Drawing

$root = "C:\Personal-Projects\personal-portfolio-website\public\photography"

function Get-Orientations([string]$dir) {
    $list = @()
    Get-ChildItem $dir -Filter *.jpg | Sort-Object Name | ForEach-Object {
        $st = [System.IO.File]::Open($_.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
        $im = [System.Drawing.Image]::FromStream($st, $false, $false)
        $orient = if ($im.Height -gt $im.Width) { "P" } else { "L" }
        $list += $orient
        $im.Dispose()
        $st.Close()
    }
    return $list
}

foreach ($album in (Get-ChildItem $root -Directory | Sort-Object Name)) {
    $orients = Get-Orientations $album.FullName
    $p = ($orients | Where-Object { $_ -eq "P" }).Count
    $l = ($orients | Where-Object { $_ -eq "L" }).Count
    Write-Host ("{0,-9} total={1,-4} portrait={2,-4} landscape={3}" -f $album.Name, $orients.Count, $p, $l)

    if ($album.Name -eq "idyll") {
        # Simulate the pairing rule.
        $pairs = 0
        $plates = 0
        $i = 0
        while ($i -lt $orients.Count) {
            if ($orients[$i] -eq "P" -and ($i + 1) -lt $orients.Count -and $orients[$i + 1] -eq "P") {
                $pairs++
                $i += 2
            }
            else {
                $plates++
                $i += 1
            }
        }
        Write-Host ("           idyll spreads: {0} portrait pairs + {1} single plates = {2} screens" -f $pairs, $plates, ($pairs + $plates))
        Write-Host ("           sequence: {0}" -f ($orients -join ""))
    }
}
