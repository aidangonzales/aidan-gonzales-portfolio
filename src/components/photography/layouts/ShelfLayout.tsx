"use client";

import { useState } from "react";

import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import { framePercent } from "@/lib/frame";
import PhotoFrame from "../PhotoFrame";
import Lightbox from "../Lightbox";
import Reveal from "../Reveal";
import ExifLine from "../ExifLine";

/**
 * Relic — the cabinet.
 *
 * The album is a collection of objects, so it is presented as one. Every
 * photograph is mounted on cream mat board, stood on a brass shelf, and captioned
 * with an accession number the way a museum plate is captioned. The shelves are
 * lit from above by the album's lamp, which is why the top of the page is warmer
 * than the bottom.
 *
 * Objects are bottom-aligned, like things standing on a surface rather than
 * pictures hung on a wall. Every piece is the same print size; the skyline still
 * varies, but for a reason you can see — a portrait standing on a shelf is simply
 * taller than a landscape.
 *
 * There is no scroll-driven spectacle here, and there shouldn't be. These are
 * small, detailed photographs, and the useful interaction is picking one up,
 * which the lightbox does. The only motion is each shelf's contents lifting into
 * place, staggered left to right, as though being set down one at a time.
 */

/** Long edge of a frame, as a percentage of the shelf width. */
const DESKTOP_LONG_EDGE_PCT = 22;
const MOBILE_LONG_EDGE_PCT = 70;

/** A shelf closes once it has reached `min`, and never exceeds `max`. */
const DESKTOP_FILL = { min: 78, max: 96 };
const MOBILE_FILL = { min: 60, max: 100 };

/** Below this fill a shelf is left-aligned rather than spaced edge to edge. */
const SPREAD_THRESHOLD = 70;

type ShelfItem = {
  photo: Photo;
  /** Global position in the album, used for numbering and the lightbox. */
  index: number;
  /** Width as a percentage of the shelf. */
  width: number;
};

function packShelves(
  photos: Photo[],
  longEdgePercent: number,
  fill: { min: number; max: number },
): ShelfItem[][] {
  const shelves: ShelfItem[][] = [];
  let current: ShelfItem[] = [];
  let total = 0;

  photos.forEach((photo, index) => {
    const width = framePercent(photo, longEdgePercent);

    const shouldClose =
      current.length > 0 && (total >= fill.min || total + width > fill.max);

    if (shouldClose) {
      shelves.push(current);
      current = [];
      total = 0;
    }

    current.push({ photo, index, width });
    total += width;
  });

  if (current.length > 0) shelves.push(current);

  return shelves;
}

export default function ShelfLayout({
  album,
  photos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const desktopShelves = packShelves(photos, DESKTOP_LONG_EDGE_PCT, DESKTOP_FILL);
  const mobileShelves = packShelves(photos, MOBILE_LONG_EDGE_PCT, MOBILE_FILL);

  return (
    <>
      <div className="hidden px-[6vw] pb-24 md:block">
        {desktopShelves.map((shelf, shelfIndex) => (
          <Shelf
            key={shelf[0].photo.id}
            album={album}
            shelf={shelf}
            total={photos.length}
            onOpen={setOpenIndex}
            eager={shelfIndex === 0}
            sizes="20vw"
          />
        ))}
      </div>

      <div className="px-5 pb-16 md:hidden">
        {mobileShelves.map((shelf, shelfIndex) => (
          <Shelf
            key={shelf[0].photo.id}
            album={album}
            shelf={shelf}
            total={photos.length}
            onOpen={setOpenIndex}
            eager={shelfIndex === 0}
            sizes="60vw"
          />
        ))}
      </div>

      <Lightbox
        photos={photos}
        album={album}
        index={openIndex}
        onClose={() => setOpenIndex(null)}
        onNavigate={setOpenIndex}
      />
    </>
  );
}

function Shelf({
  album,
  shelf,
  total,
  onOpen,
  eager,
  sizes,
}: {
  album: Album;
  shelf: ShelfItem[];
  total: number;
  onOpen: (index: number) => void;
  eager: boolean;
  sizes: string;
}) {
  const digits = String(total).length;

  // A well-filled shelf is spaced edge to edge. A sparse one — the last shelf of
  // the album, usually — is left-aligned instead, since spreading two objects
  // across the full width would leave an obvious hole rather than looking placed.
  const fill = shelf.reduce((sum, item) => sum + item.width, 0);
  const spread = fill >= SPREAD_THRESHOLD;

  const firstNumber = String(shelf[0].index + 1).padStart(digits, "0");
  const lastNumber = String(shelf[shelf.length - 1].index + 1).padStart(digits, "0");

  return (
    <div className="mb-14 sm:mb-20">
      {/* items-end seats every object on the shelf regardless of its height. */}
      <div
        className={`flex items-end gap-5 sm:gap-7 ${
          spread ? "justify-between" : "justify-start"
        }`}
      >
        {shelf.map(({ photo, index, width }, positionOnShelf) => (
          <Reveal
            key={photo.id}
            motion={album.motion}
            className="ph-shelf-item"
            style={{ width: `${width}%` }}
            // Set down one at a time, left to right.
            delay={positionOnShelf * 80}
          >
            <button
              type="button"
              onClick={() => onOpen(index)}
              aria-label={`Open ${photo.alt}`}
              className="block w-full text-left"
            >
              {/* Mat board: cream card, cut wider at the foot, as mats are. */}
              <div className="ph-mat">
                <PhotoFrame
                  photo={photo}
                  sizes={sizes}
                  priority={eager && positionOnShelf < 3}
                >
                  {/* The plate is printed on the mat, not floated beneath it. */}
                  <div className="mt-[5%] flex items-baseline justify-between gap-3">
                    <span
                      className="ph-label"
                      style={{ color: "#3A342A", opacity: 0.75 }}
                    >
                      {album.voice.unit} {String(index + 1).padStart(digits, "0")}
                    </span>
                    {photo.meta.focalLength && (
                      <span
                        className="ph-label"
                        style={{ color: "#3A342A", opacity: 0.45 }}
                      >
                        {photo.meta.focalLength}mm
                      </span>
                    )}
                  </div>

                  {/* Printed under the plate when the EXIF switch is on. */}
                  <ExifLine
                    photo={photo}
                    album={album}
                    className="mt-[3%]"
                    color="#5A5145"
                  />
                </PhotoFrame>
              </div>
            </button>
          </Reveal>
        ))}
      </div>

      {/* The shelf itself, and the light it throws back. */}
      <div className="ph-shelf mt-5 w-full" />
      <div className="ph-shelf-glow w-full" aria-hidden="true" />

      <p
        className="ph-label mt-3 text-right"
        style={{ color: album.canvas.inkMuted, opacity: 0.5 }}
      >
        {album.voice.unit} {firstNumber}
        {shelf.length > 1 ? `–${lastNumber}` : ""}
      </p>
    </div>
  );
}
