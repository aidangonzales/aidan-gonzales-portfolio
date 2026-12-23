import Image from "next/image";
import Link from "next/link";

import { DISPLAY_FONT_CLASS, section, type Album } from "@/data/photography";
import type { AlbumFacts, Photo } from "@/lib/photography";
import Colophon from "./Colophon";

/**
 * The end of an album.
 *
 * Three things, in this order: the colophon, which is the technical truth about
 * what you just looked at; a signature, because a body of work should end with the
 * name of whoever made it; and a door into the next album.
 *
 * The authored note used to open this sequence. It has moved to the *entrance* of
 * each album (see WallText) — a paragraph placed after the last of seventy-five
 * photographs is a paragraph almost nobody reads, and it was the only writing in
 * the section that came from a person rather than from a file header.
 *
 * The door shows the next album's cover behind the next album's title set in the
 * next album's own display face — so the change of world is announced before you
 * click, not after. Getting to the end of one album and being told what the next
 * one looks like is how a body of work reads as a body of work rather than as
 * five folders.
 *
 * A server component.
 */
export default function AlbumFooter({
  album,
  facts,
  nextAlbum,
  nextCover,
  previousAlbum,
}: {
  album: Album;
  facts: AlbumFacts;
  nextAlbum: Album;
  nextCover: Photo | null;
  previousAlbum: Album;
}) {
  return (
    <footer className="relative">
      <Colophon album={album} facts={facts} className="pb-16 pt-28 sm:pt-36" />

      {/*
        The signature.
        
        Set in this album's own display face, which means the one constant human
        presence in the section still speaks in the voice of the room it is
        standing in — a didone in Relic, a poster condensed in Grit. It is the last
        thing in the album before the door, where a print is signed.
      */}
      <div className="mx-auto w-full max-w-5xl px-6 pb-28 sm:px-10 sm:pb-36">
        <div className="ph-rule mb-8 w-full" />

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p
              className="ph-label"
              style={{ color: album.canvas.accent, opacity: 0.85 }}
            >
              Photographs by
            </p>
            <p
              className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-signature mt-3`}
              style={{
                color: album.canvas.ink,
                opacity: 0.92,
                textTransform:
                  album.voice.display === "didone" ||
                  album.voice.display === "poster"
                    ? "uppercase"
                    : "none",
                letterSpacing:
                  album.voice.display === "didone" ? "0.08em" : undefined,
              }}
            >
              {section.author}
            </p>
          </div>

          <p
            className="ph-label text-right"
            style={{ color: album.canvas.inkMuted, opacity: 0.55 }}
          >
            {album.title}
            {facts.years ? ` · ${facts.years}` : ""}
          </p>
        </div>
      </div>

      {/* Door into the next album. */}
      <Link
        href={`/photography/${nextAlbum.slug}`}
        /*
          Declares which way the journey is going, so the album page can animate
          the arrival downward. Direction is not something the router can infer —
          these five albums are a ring, not a tree — so the link that was clicked
          has to say. See the ViewTransition in app/photography/[album]/page.tsx.
        */
        transitionTypes={["album-next"]}
        className="group relative block overflow-hidden"
        style={{ background: nextAlbum.canvas.background }}
        aria-label={`Next album: ${nextAlbum.title}`}
      >
        {nextCover && (
          <Image
            src={nextCover.src}
            alt=""
            aria-hidden="true"
            fill
            sizes="100vw"
            className="object-cover opacity-30 transition-all duration-[1200ms] ease-out group-hover:scale-105 group-hover:opacity-45"
          />
        )}

        {/* Tints the cover toward the next album's own canvas. */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to top, ${nextAlbum.canvas.background} 4%, ${nextAlbum.canvas.background}b3 60%, ${nextAlbum.canvas.background}80 100%)`,
          }}
        />

        <div className="relative flex min-h-[46svh] flex-col justify-center px-6 py-20 text-center sm:px-10">
          <span
            className="ph-label"
            style={{ color: nextAlbum.canvas.accent }}
          >
            Next
          </span>

          <span
            className={`${DISPLAY_FONT_CLASS[nextAlbum.voice.display]} mt-5 block transition-transform duration-[900ms] ease-out group-hover:-translate-y-1`}
            style={{
              fontSize: "clamp(2.75rem, 11vw, 7rem)",
              lineHeight: 0.92,
              letterSpacing:
                nextAlbum.voice.display === "didone"
                  ? "0.06em"
                  : nextAlbum.voice.display === "poster"
                    ? "-0.01em"
                    : "-0.02em",
              textTransform:
                nextAlbum.voice.display === "didone" ||
                nextAlbum.voice.display === "poster"
                  ? "uppercase"
                  : "none",
              color: nextAlbum.canvas.ink,
            }}
          >
            {nextAlbum.title}
          </span>

          <span
            className="mt-5 text-base"
            style={{ color: nextAlbum.canvas.ink, opacity: 0.6 }}
          >
            {nextAlbum.voice.subtitle}
          </span>
        </div>
      </Link>

      {/* Quiet row out: back one album, or back to the index. */}
      <nav
        className="flex items-center justify-between px-6 py-10 sm:px-10"
        aria-label="Album navigation"
      >
        <Link
          href={`/photography/${previousAlbum.slug}`}
          // Same journey, travelled backwards: the arriving album drops in from above.
          transitionTypes={["album-prev"]}
          className="ph-label ph-underline"
          style={{ color: album.canvas.inkMuted }}
        >
          <span aria-hidden="true">&#8592;&nbsp;</span>
          {previousAlbum.title}
        </Link>

        <Link
          href="/photography"
          className="ph-label ph-underline"
          style={{ color: album.canvas.inkMuted }}
        >
          All albums
        </Link>
      </nav>
    </footer>
  );
}
