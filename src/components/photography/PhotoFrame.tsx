"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";

import type { Photo } from "@/lib/photography";

/**
 * A single photograph.
 *
 * Never crops: the frame takes the image's own aspect ratio, so 3:2 landscape and
 * 2:3 portrait both render whole. Fades in on decode against the album canvas so
 * there is no empty-frame flash while scrolling.
 *
 * Captions are deliberately *not* handled here. Where the technical line belongs
 * is one of the things that distinguishes the albums from each other — printed on
 * Relic's mat, stamped in the corner of a Grit tile, set in the rebate between
 * two frames of Us, quietly under an Idyll plate — so each layout places its own
 * using <ExifLine>. This component only puts the photograph on the page.
 */

type PhotoFrameProps = {
  photo: Photo;
  /** Responsive size hint; each layout knows how wide the photo will render. */
  sizes: string;
  /** Only the first photograph of an album should be eager. */
  priority?: boolean;
  className?: string;
  /** Additional transform applied on top of the fade (e.g. tilt or zoom). */
  style?: CSSProperties;
  /**
   * Overrides how the image sizes itself. Defaults to filling its container's
   * width; height-constrained layouts pass their own classes.
   */
  imageClassName?: string;
  /**
   * Higher than the default 75. Reserved for photographs shown large — hero
   * covers and the lightbox — where compression artefacts in smooth tone are
   * visible. Requires the quality to be allowlisted in next.config.ts.
   */
  quality?: 75 | 90;
  /** Anything drawn over the photograph, such as a hover number. */
  children?: ReactNode;
};

export default function PhotoFrame({
  photo,
  sizes,
  priority = false,
  className = "",
  style,
  imageClassName = "h-auto w-full",
  quality,
  children,
}: PhotoFrameProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <figure className={`relative m-0 ${className}`} style={style}>
      <Image
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        quality={quality}
        onLoad={() => setLoaded(true)}
        className={`${imageClassName} transition-opacity duration-700 ease-out ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
      {children}
    </figure>
  );
}
