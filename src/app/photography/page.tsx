import { formatSpan, getAlbums } from "@/lib/photography";
import AlbumIndex from "@/components/photography/AlbumIndex";

/**
 * /photography — the album index.
 *
 * Statically rendered, so the folder scan happens at build time. The whole-section
 * totals are derived here rather than in the client component, because they come
 * from reading every JPEG in every album and that is a build-time job.
 */
export const dynamic = "force-static";

export default function PhotographyPage() {
  const albums = getAlbums();

  const count = albums.reduce((sum, album) => sum + album.photos.length, 0);

  // Bounds across the whole section. Taken from the raw dates rather than from
  // the per-album labels, because album order is registry order and has nothing
  // to do with when anything was taken.
  const dates = albums
    .flatMap((album) => [album.facts.firstDate, album.facts.lastDate])
    .filter((date): date is string => Boolean(date))
    .sort();

  // Every album so far reports the same body; if that ever stops being true, say
  // how many there are rather than silently picking one.
  const bodies = [...new Set(albums.flatMap((album) => album.facts.cameras))];

  return (
    <AlbumIndex
      albums={albums}
      totals={{
        count,
        span: formatSpan(dates[0] ?? null, dates[dates.length - 1] ?? null),
        camera:
          bodies.length === 1
            ? bodies[0]
            : bodies.length > 1
              ? `${bodies.length} bodies`
              : null,
      }}
    />
  );
}
