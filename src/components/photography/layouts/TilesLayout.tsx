"use client";

import { useState } from "react";

import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import PhotoFrame from "../PhotoFrame";
import Lightbox from "../Lightbox";
import Reveal from "../Reveal";

/**
 * Grit — the wall.
 *
 * Built on square cells: a landscape frame occupies 3 by 2 cells and a portrait
 * 2 by 3. Both are exactly 3:2, so every photograph tiles the grid perfectly at
 * its true aspect ratio — nothing is cropped and nothing is letterboxed. Gutters
 * are zero, so adjacent frames butt against each other into one continuous
 * surface, which is the point for street work that gains from repetition and
 * comparison.
 *
 * Frames are reordered into whole bands first, because in file order the grid
 * could not tile and the wall came out full of holes. See packWall.
 *
 * What makes it Grit rather than a grid:
 *
 *  - The wall is monochrome. Thirty-seven colour frames pasted edge to edge fight
 *    each other; in grey they read as one body of work, and the differences that
 *    matter — light, gesture, geometry — come forward.
 *  - Colour returns under the pointer, and returns as a cut. Ninety milliseconds,
 *    linear, no easing. A slow dissolve would be a gentler album.
 *  - The number is stencilled straight onto the frame in hazard red, like
 *    something sprayed on a hoarding rather than a caption set beneath a picture.
 *
 * All of that is in the stylesheet (.ph-tile, .ph-stencil); this component only
 * builds the grid.
 */
/**
 * Order the wall so that it actually tiles.
 *
 * The grid is six columns on a phone and twelve on a desktop. A landscape frame
 * spans three columns and a portrait two, which means a band of six can be filled
 * by two landscapes (3+3) or three portraits (2+2+2) — and by nothing else. Put a
 * landscape next to a portrait and you have 3+2=5 with a one-column gap that no
 * frame can ever occupy, because the narrowest frame is two columns wide.
 *
 * In file order Grit alternates orientation constantly, so the wall was opening
 * about eight dead columns: visible black holes in the one album whose whole
 * argument is that the frames butt together into a single continuous surface.
 * `grid-auto-flow: dense` cannot help, since it can only backfill a hole something
 * actually fits in.
 *
 * So frames are grouped into whole bands before they are laid out — landscapes in
 * pairs, portraits in threes — and the two kinds of band are interleaved so the
 * wall still mixes orientations as you go down it rather than sorting itself into
 * a block of one and then a block of the other. Both band shapes are worth exactly
 * six columns, so they tile six and twelve equally well.
 *
 * Reordering is legitimate here and would not be in every album: this is the album
 * whose note says these gain from repetition and that none of them gets a wall to
 * itself. Us, by contrast, is a roll in sequence and must never be reordered.
 */
function packWall(photos: Photo[]): Photo[] {
  const portraits = photos.filter((photo) => photo.orientation === "portrait");
  const landscapes = photos.filter((photo) => photo.orientation !== "portrait");

  const PORTRAITS_PER_BAND = 3;
  const LANDSCAPES_PER_BAND = 2;

  const portraitBands = Math.ceil(portraits.length / PORTRAITS_PER_BAND);
  const landscapeBands = Math.ceil(landscapes.length / LANDSCAPES_PER_BAND);

  let portraitsLeft = portraitBands;
  let landscapesLeft = landscapeBands;
  let p = 0;
  let l = 0;

  const packed: Photo[] = [];

  while (p < portraits.length || l < landscapes.length) {
    /*
     * Take from whichever orientation has proportionally more bands still to
     * place. That keeps them interleaved for the whole height of the wall instead
     * of exhausting one and finishing with a run of the other.
     */
    const takePortrait =
      l >= landscapes.length ||
      (p < portraits.length &&
        portraitsLeft / Math.max(1, portraitBands) >=
          landscapesLeft / Math.max(1, landscapeBands));

    if (takePortrait) {
      packed.push(...portraits.slice(p, p + PORTRAITS_PER_BAND));
      p += PORTRAITS_PER_BAND;
      portraitsLeft -= 1;
    } else {
      packed.push(...landscapes.slice(l, l + LANDSCAPES_PER_BAND));
      l += LANDSCAPES_PER_BAND;
      landscapesLeft -= 1;
    }
  }

  return packed;
}

export default function TilesLayout({
  album,
  photos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // Wall order, not file order. The lightbox is handed the same array so that its
  // index and the stencilled number on the frame always agree.
  const wall = packWall(photos);
  const digits = String(wall.length).length;

  return (
    <>
      {/*
        The container query wrapper is what keeps the cells square: see .ph-wall
        in photography.css. The Lightbox is deliberately outside it, because
        `container-type` makes an element a containing block for fixed children.
      */}
      <div className="ph-wall-frame" style={{ background: album.canvas.surface }}>
        <div
          className="ph-wall grid grid-cols-6 gap-0 lg:grid-cols-12"
          style={{ gridAutoFlow: "dense" }}
        >
        {wall.map((photo, index) => {
          const isPortrait = photo.orientation === "portrait";

          // 2x3 cells for portrait, 3x2 for landscape — both exactly 3:2.
          const span = isPortrait
            ? "col-span-2 row-span-3"
            : "col-span-3 row-span-2";

          const sizes = isPortrait
            ? "(min-width: 1024px) 16.7vw, 33vw"
            : "(min-width: 1024px) 25vw, 50vw";

          return (
            <Reveal
              key={photo.id}
              motion={album.motion}
              className={span}
              // Frames land in loose runs rather than all at once, which reads as
              // paste-up rather than a page loading.
              delay={(index % 6) * 45}
              rootMargin="0px 0px -4% 0px"
            >
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                aria-label={`Open ${photo.alt}`}
                className="ph-tile group relative block h-full w-full overflow-hidden focus-visible:z-10"
              >
                <PhotoFrame
                  photo={photo}
                  sizes={sizes}
                  priority={index < 4}
                  className="h-full w-full"
                  imageClassName="absolute inset-0 h-full w-full object-cover"
                />

                <span className="ph-stencil ph-label" aria-hidden="true">
                  {album.voice.unit} {String(index + 1).padStart(digits, "0")}
                </span>
              </button>
            </Reveal>
          );
        })}
        </div>
      </div>

      <Lightbox
        photos={wall}
        album={album}
        index={openIndex}
        onClose={() => setOpenIndex(null)}
        onNavigate={setOpenIndex}
      />
    </>
  );
}
