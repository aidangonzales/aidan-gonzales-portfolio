param(
    [string]$CsvPath = "C:\Personal-Projects\personal-portfolio-website\scripts\photo-classification.csv"
)

$rows = Get-Content $CsvPath |
    Where-Object { -not $_.StartsWith("#") -and $_.Trim() -ne "" } |
    ConvertFrom-Csv

$rows | Group-Object album | Sort-Object Count -Descending | ForEach-Object {
    Write-Host ("{0,-12} {1}" -f $_.Name, $_.Count)
}

Write-Host ("{0,-12} {1}" -f "TOTAL", $rows.Count)

# Sanity: any filenames duplicated or missing an album?
$dupes = $rows | Group-Object filename | Where-Object { $_.Count -gt 1 }
if ($dupes) { Write-Host "DUPLICATES:"; $dupes | ForEach-Object { Write-Host $_.Name } }
else { Write-Host "no duplicate filenames" }

$blank = $rows | Where-Object { [string]::IsNullOrWhiteSpace($_.album) }
Write-Host ("unassigned: " + $blank.Count)
