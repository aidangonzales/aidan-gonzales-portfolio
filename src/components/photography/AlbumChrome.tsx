"use client";

import Link from "next/link";

import type { Album } from "@/data/photography";
import { useMetadata } from "./MetadataProvider";

/**
 * The only fixed furniture in an album: a way back, the album's name, and a
 * switch for the technical detail.
 *
 * It sits in a short scrim of the album's own background colour so it stays
 * legible over a photograph that runs to the top of the page, and it takes its
 * type colour from the album, so the same bar reads as brass in Relic and as
 * cold grey in Nocturne.
 */
export function AlbumChrome({
  album,
  photoCount,
}: {
  album: Album;
  photoCount: number;
}) {
  const { showMetadata, toggleMetadata } = useMetadata();

  // Albums that open on something other than their own canvas say so in the
  // registry; everyone else scrims in the page colour.
  const chrome = album.chrome ?? {
    scrim: album.canvas.background,
    ink: album.canvas.ink,
    muted: album.canvas.inkMuted,
  };

  return (
    <header
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-4 px-4 pb-8 pt-4 sm:px-6 sm:pt-5"
      style={{
        background: `linear-gradient(to bottom, ${chrome.scrim} 0%, ${chrome.scrim}cc 45%, transparent 100%)`,
      }}
    >
      <Link
        href="/photography"
        className="ph-label ph-underline pointer-events-auto"
        style={{ color: chrome.ink }}
      >
        <span aria-hidden="true">&#8592;&nbsp;</span>All albums
      </Link>

      <div className="flex items-center gap-5">
        <span
          className="ph-label hidden sm:inline"
          style={{ color: chrome.muted }}
        >
          {album.title}
          <span style={{ color: album.canvas.accent }}> · </span>
          {photoCount} {album.voice.unitPlural}
        </span>

        <button
          type="button"
          onClick={toggleMetadata}
          aria-pressed={showMetadata}
          title="Show camera settings (I)"
          className="ph-label pointer-events-auto flex items-center gap-2"
          style={{ color: chrome.ink, opacity: showMetadata ? 1 : 0.6 }}
        >
          {/* Filled when on, hollow when off — readable without reading. */}
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] rounded-full"
            style={{
              background: showMetadata ? album.canvas.accent : "transparent",
              boxShadow: `inset 0 0 0 1px ${album.canvas.accent}`,
            }}
          />
          Exif
        </button>
      </div>
    </header>
  );
}
