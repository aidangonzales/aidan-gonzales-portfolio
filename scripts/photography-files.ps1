<#
    The photography section's footprint, in one place.

    Dot-sourced by snapshot-photography.ps1 and revert-photography.ps1 so a
    snapshot and a restore can never disagree about what the section consists of.

    $PhotographyDirectories are handled wholesale: on restore they are deleted and
    copied back, which is what removes files added after the snapshot was taken.
    Every new photography component belongs inside one of them.

    $PhotographyFiles are overwritten in place. These are shared files that the
    photography section only partly owns, so they must never be deleted.
#>

$PhotographyDirectories = @(
    "src\app\photography",
    "src\components\photography"
)

$PhotographyFiles = @(
    "src\data\photography.ts",
    "src\lib\photography.ts",
    "src\lib\frame.ts",
    "src\lib\jpeg.ts",
    "src\app\globals.css",
    "next.config.ts",
    # Owned by the portfolio, but carries one attribute the photography section
    # depends on: data-scroll-behavior="smooth" on <html>, without which Next 16
    # animates the scroll to the top of a newly opened album instead of snapping
    # there, tripping every scroll reveal on the way past. Listed so a revert is
    # complete rather than leaving one edit stranded.
    #
    # Snapshots taken before this line existed do not contain the file, and a
    # restore from one of those will say so and leave it alone.
    "src\app\layout.tsx"
)
