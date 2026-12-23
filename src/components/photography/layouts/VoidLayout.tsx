import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import { frameWidth } from "@/lib/frame";
import PhotoFrame from "../PhotoFrame";
import Reveal from "../Reveal";
import ExifLine from "../ExifLine";

/**
 * Nocturne — the walk.
 *
 * Seventy of these seventy-five frames were made between dusk and dawn, so the
 * page is true black and the photographs bleed into it: no frames, no borders, no
 * rhythm you can predict. Each one sits off-centre with a long emptiness before
 * the next, so scrolling the album feels like walking a dark street rather than
 * reading a feed.
 *
 * Three things carry the album:
 *
 *  - The emptiness. It is the subject as much as the frames are, and it is why
 *    this album is the only one that never shows you two photographs at once.
 *    It also contracts as you go: the walk starts slow and gathers pace, so
 *    seventy-five frames have an arc rather than a loop. See CLOSING_PACE.
 *  - The arrival. Every frame resolves out of black — blurred, slightly large,
 *    then settling — which is what your eyes actually do at night.
 *  - The clock. Each frame carries the time it was taken, set down the margin in
 *    the album's cold blue. It is read from the file, so 02:14 means 02:14.
 *
 * A server component apart from the reveals and the EXIF line, which need the
 * browser and are isolated in their own small client components.
 */

/**
 * Long edge of every frame. Bounded by height on wide screens and by width on
 * narrow ones, so a portrait never runs off the bottom and a landscape never runs
 * off the side.
 *
 * 86vw rather than something closer to full width because the placements below
 * shift frames by up to 8% of the page: 8 + 86 leaves 6vw of margin, which is
 * what the timestamp hangs in. Any wider and a shifted landscape frame would push
 * the page sideways on a tall, narrow window.
 */
const LONG_EDGE = "min(78vh, 86vw)";

/**
 * Horizontal placements, cycled so the eye never settles. Each carries the side
 * its timestamp hangs on — always the side with room for it.
 */
const PLACEMENTS = [
  { position: "mr-auto ml-0 sm:ml-[8%]", stamp: "right" },
  { position: "ml-auto mr-0 sm:mr-[7%]", stamp: "left" },
  { position: "mx-auto", stamp: "right" },
  { position: "ml-auto mr-0 sm:mr-[3%]", stamp: "left" },
  { position: "mr-auto ml-0 sm:ml-[5%]", stamp: "right" },
] as const;

/**
 * Vertical breathing room, in vh, in its own cycle of five against the three-plus
 * cycle of placements so no repeating beat is audible.
 */
const VOIDS = [22, 38, 28, 52, 32] as const;

/**
 * How much of that breathing room survives by the end of the album.
 *
 * Seventy-five frames at a flat average of 34vh of emptiness each is around
 * eighty-five screens of scrolling, and the emptiness is the same at frame
 * seventy-four as at frame two. That is a loop, not a walk. The voids contract
 * steadily across the run instead: the album opens as spacious as it ever was —
 * the arrival is the part that has to be slow — and then gathers pace, so the last
 * stretch moves at roughly half the spacing of the first.
 *
 * It gives the album a shape it did not have, and takes about a quarter off the
 * total scroll as a side effect rather than as the point. 0.5 is a floor, not a
 * target: at the smallest void in the cycle it still leaves 11vh between frames,
 * which is more air than any other album gives a photograph.
 */
const CLOSING_PACE = 0.5;

export default function VoidLayout({
  album,
  photos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const digits = String(photos.length).length;
  const lastIndex = Math.max(1, photos.length - 1);

  return (
    <div className="pb-[16vh]">
      {photos.map((photo, index) => {
        const placement = PLACEMENTS[index % PLACEMENTS.length];

        // 1 at the first frame, CLOSING_PACE at the last.
        const pace = 1 - (1 - CLOSING_PACE) * (index / lastIndex);
        const gap = VOIDS[index % VOIDS.length] * pace;

        return (
          <Reveal
            key={photo.id}
            motion={album.motion}
            className={`relative ${placement.position}`}
            style={{
              width: frameWidth(photo, LONG_EDGE),
              marginTop: `${gap.toFixed(1)}vh`,
            }}
            rootMargin="0px 0px -18% 0px"
          >
            {/*
              Time and frame number, set vertically in the margin. Hidden on
              narrow screens, where the frame takes the full width and there is
              no margin to hang anything in.
            */}
            <span
              className="ph-label ph-stamp absolute top-0 hidden select-none sm:block"
              style={{
                color: album.canvas.accent,
                opacity: 0.55,
                ...(placement.stamp === "left"
                  ? { right: "calc(100% + 1.25rem)" }
                  : { left: "calc(100% + 1.25rem)" }),
              }}
              aria-hidden="true"
            >
              {photo.meta.takenAt ?? String(photo.index + 1).padStart(digits, "0")}
            </span>

            <PhotoFrame
              photo={photo}
              sizes="(min-width: 640px) 50vw, 86vw"
              priority={index === 0}
              quality={index === 0 ? 90 : undefined}
            >
              <ExifLine photo={photo} album={album} className="mt-3" showLens />
            </PhotoFrame>
          </Reveal>
        );
      })}

      {/* The album ends the way it ran: on nothing. */}
      <div className="mt-[36vh] flex flex-col items-center gap-5" aria-hidden="true">
        <span className="h-16 w-px" style={{ background: album.canvas.accent, opacity: 0.4 }} />
        <span className="ph-label" style={{ color: album.canvas.inkMuted }}>
          Last frame
        </span>
      </div>
    </div>
  );
}
