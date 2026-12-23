"use client";

import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import { useMetadata } from "./MetadataProvider";

/**
 * The technical line for one photograph, shown only while EXIF is switched on.
 *
 * Every album prints it somewhere different — on a mat, in a rebate, under a
 * plate — so placement and colour are the caller's business and only the content
 * and the on/off state live here.
 */

/** Focal length, aperture, shutter, ISO — in that order, as a photographer says it. */
export function exposureOf(photo: Photo): string {
  const { meta } = photo;
  return [
    meta.focalLength ? `${meta.focalLength}mm` : null,
    meta.aperture ? `f/${meta.aperture}` : null,
    meta.shutter,
    meta.iso ? `ISO ${meta.iso}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");
}

/** Date, and the time of day when the file knows it. */
export function whenOf(photo: Photo): string | null {
  const { takenOn, takenAt } = photo.meta;
  if (!takenOn) return null;
  return takenAt ? `${takenOn}  ${takenAt}` : takenOn;
}

export default function ExifLine({
  photo,
  album,
  /**
   * `scrim` floats the line over the bottom of the photograph behind a soft
   * gradient, for frames that fill their container. `plain` sets it as text in
   * the flow, for albums that print their captions on a surface.
   */
  mode = "plain",
  className = "",
  /** Also print the lens name. Off in dense layouts, where it is noise. */
  showLens = false,
  /**
   * Overrides the ink. Relic prints its captions on cream mat board rather than
   * on the page, so the album's own muted ink would be the wrong colour there.
   */
  color,
}: {
  photo: Photo;
  album: Album;
  mode?: "scrim" | "plain";
  className?: string;
  showLens?: boolean;
  color?: string;
}) {
  const { showMetadata } = useMetadata();
  if (!showMetadata) return null;

  const exposure = exposureOf(photo);
  const when = whenOf(photo);
  const lens = showLens ? photo.meta.lens : null;

  const parts = [exposure, lens, when].filter(
    (part): part is string => Boolean(part && part.length > 0),
  );
  if (parts.length === 0) return null;

  if (mode === "scrim") {
    return (
      <figcaption
        className={`ph-label pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap gap-x-4 gap-y-1 px-3 pb-2 pt-10 ${className}`}
        style={{
          background:
            "linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0.35) 55%, transparent)",
          color: "rgba(255,255,255,0.86)",
        }}
      >
        {parts.map((part) => (
          <span key={part}>{part}</span>
        ))}
      </figcaption>
    );
  }

  return (
    <figcaption
      className={`ph-label flex flex-wrap gap-x-4 gap-y-1 ${className}`}
      style={{ color: color ?? album.canvas.inkMuted }}
    >
      {parts.map((part) => (
        <span key={part}>{part}</span>
      ))}
    </figcaption>
  );
}
