import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import { frameWidth } from "@/lib/frame";
import PhotoFrame from "../PhotoFrame";
import Reveal from "../Reveal";
import ExifLine from "../ExifLine";

/**
 * Idyll — the book.
 *
 * Grouping follows one rule, so the rhythm never looks accidental: two portraits
 * make a spread, and a landscape always stands alone as a full plate. A portrait
 * is never set beside a landscape — at a shared height a landscape is more than
 * twice the width, so those pairs read as one photograph with an offcut beside it.
 *
 * Every frame is the same print size, plates included. Giving plates their own
 * larger size was the other inconsistency here: it made the same photograph look
 * more important depending on what happened to sit next to it in the folder.
 *
 * What makes it a book rather than a list of centred images:
 *
 *  - One spread fills the screen, and only one. You arrive at a page, not at a
 *    position in a feed.
 *  - Running heads and folios. The album's name sits at the top outer corner of
 *    every spread and the plate numbers at the foot, in the album's own book face,
 *    which is the single strongest signal that this is printed matter.
 *  - Paper. The canvas carries a fibre wash and the plates sit on a slightly
 *    warmer panel with a printed edge, so a bright frame has somewhere to stop.
 *  - The turn. Plates leaf up into place slowly and never move again.
 *
 * A server component; the reveals and the EXIF line are the only client parts.
 */

/**
 * Long edge of every frame. The width bound is set so that a pair of portraits
 * plus the gutter always fits across the page.
 */
const LONG_EDGE = "min(70vh, 60vw)";
/** Gutter between the halves of a spread, in rem. */
const GUTTER_REM = 2;

/**
 * Group photographs into spreads: consecutive portraits pair up, everything else
 * stands alone. Derived from order and orientation only, so dropping in new files
 * needs no configuration.
 */
function buildSpreads(photos: Photo[]): Photo[][] {
  const spreads: Photo[][] = [];
  let index = 0;

  while (index < photos.length) {
    const photo = photos[index];
    const next = photos[index + 1];

    const canPair =
      photo.orientation === "portrait" && next?.orientation === "portrait";

    if (canPair) {
      spreads.push([photo, next]);
      index += 2;
    } else {
      spreads.push([photo]);
      index += 1;
    }
  }

  return spreads;
}

export default function SpreadLayout({
  album,
  photos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const spreads = buildSpreads(photos);
  const digits = String(photos.length).length;

  return (
    <div className="relative">
      {/* Spreads — medium viewports and up. */}
      <div className="hidden md:block">
        {spreads.map((spread, spreadIndex) => (
          <section
            key={spread[0].id}
            className="relative flex min-h-[100svh] flex-col justify-center px-10 py-16 lg:px-20"
          >
            {/* Running head, at the top outer corner, as a book sets it. */}
            <div className="absolute inset-x-10 top-10 flex items-baseline justify-between lg:inset-x-20">
              <span
                className="ph-label"
                style={{ color: album.canvas.inkMuted, opacity: 0.6 }}
              >
                {album.title}
              </span>
              <span
                className="ph-label"
                style={{ color: album.canvas.accent, opacity: 0.7 }}
              >
                {spreadIndex + 1} / {spreads.length}
              </span>
            </div>

            <div
              className="flex items-center justify-center"
              style={{ gap: `${GUTTER_REM}rem` }}
            >
              {spread.map((photo, positionOnSpread) => (
                <Reveal
                  key={photo.id}
                  motion={album.motion}
                  style={{ width: frameWidth(photo, LONG_EDGE) }}
                  delay={positionOnSpread * 140}
                  rootMargin="0px 0px -14% 0px"
                >
                  {/*
                    No mat and no border: a plate in a book is printed straight
                    onto the paper. `ph-print-paper` is only a hairline ink edge
                    and a soft shadow, so a bright frame has somewhere to stop
                    without being framed.
                  */}
                  <div className="ph-print-paper">
                    <PhotoFrame
                      photo={photo}
                      sizes="(min-width: 768px) 46vw, 92vw"
                      priority={spreadIndex === 0}
                      quality={spreadIndex === 0 ? 90 : undefined}
                    >
                      <ExifLine photo={photo} album={album} className="pt-2" />
                    </PhotoFrame>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* Folio: the plate numbers on this spread. */}
            <div className="absolute inset-x-10 bottom-10 flex justify-center lg:inset-x-20">
              <span
                className="ph-folio ph-label"
                style={{ color: album.canvas.inkMuted }}
              >
                {album.voice.unit}{" "}
                {spread
                  .map((photo) => String(photo.index + 1).padStart(digits, "0"))
                  .join(" · ")}
              </span>
            </div>
          </section>
        ))}
      </div>

      {/* Single column — narrow viewports, where pairs would be unreadable. */}
      <div className="flex flex-col gap-16 px-5 pb-16 md:hidden">
        {photos.map((photo, index) => (
          <Reveal key={photo.id} motion={album.motion}>
            <div className="ph-print-paper">
              <PhotoFrame photo={photo} sizes="92vw" priority={index === 0}>
                <ExifLine photo={photo} album={album} className="pt-2" />
              </PhotoFrame>
            </div>

            <span
              className="ph-folio ph-label mt-3 block text-center"
              style={{ color: album.canvas.inkMuted }}
            >
              {album.voice.unit} {String(index + 1).padStart(digits, "0")}
            </span>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
