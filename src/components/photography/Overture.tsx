import Image from "next/image";

import { DISPLAY_FONT_CLASS, type Album } from "@/data/photography";
import type { AlbumFacts, Photo } from "@/lib/photography";

/**
 * Title cards.
 *
 * Four of them, kept in one file on purpose: the differences between the albums
 * are the entire point, and they are only reviewable if they sit next to each
 * other. (The fifth album, Us, opens with exposed film leader inside its own
 * strip, so its title card lives in FilmstripLayout where the strip is built.)
 *
 * A title card is not a header. It is the establishing shot — the thing that
 * tells you what kind of place you have walked into before you have seen a
 * single photograph. Each one uses a different face, a different composition and
 * a different amount of the screen, and each closes with a fact drawn from the
 * files rather than a slogan.
 */

/* ─────────────────────────────────────────────────────────────── shared parts */

/** Small pulsing cue at the foot of a full-height title card. */
function ScrollCue({ album, label = "Scroll" }: { album: Album; label?: string }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-2"
      aria-hidden="true"
    >
      <span className="ph-label" style={{ color: album.canvas.inkMuted }}>
        {label}
      </span>
      <span
        className="ph-cue block h-8 w-px"
        style={{ background: album.canvas.accent }}
      />
    </div>
  );
}

/**
 * The album note — the wall text.
 *
 * The one piece of authored writing in an album, so it is set as writing: in the
 * album's own face, at a size that expects to be read. Grit is the exception —
 * its display face is a poster condensed and would be unreadable in a paragraph,
 * so its note is set in the UI sans, tight and black, which suits it anyway.
 *
 * Sets no measure of its own. Line length is a decision about the *place* the
 * paragraph is standing in — a 62-character measure is right beside a black band
 * and wrong inside the leader panel of a filmstrip — so every caller passes it,
 * usually as `ph-wall-text`.
 */
export function AlbumNote({
  album,
  className = "",
  /**
   * Overrides the ink. Grit prints its note on a black band rather than on its
   * light grey canvas, so the album's own ink — near-black — would be invisible
   * there. Same escape hatch as ExifLine's.
   */
  color,
}: {
  album: Album;
  className?: string;
  color?: string;
}) {
  const { display } = album.voice;

  const face =
    display === "poster"
      ? "font-sans text-base leading-relaxed sm:text-[1.0625rem]"
      : display === "garamond"
        ? `${DISPLAY_FONT_CLASS[display]} ph-dropcap text-[1.35rem] leading-[1.6] sm:text-[1.5rem]`
        : display === "didone"
          ? `${DISPLAY_FONT_CLASS[display]} text-[1.15rem] leading-[1.7] sm:text-[1.25rem]`
          : `${DISPLAY_FONT_CLASS[display]} text-[1.3rem] leading-[1.55] sm:text-[1.45rem]`;

  return (
    <p
      className={`${face} ${className}`}
      style={{
        color: color ?? album.canvas.ink,
        opacity: display === "poster" ? 0.88 : 0.82,
      }}
    >
      {album.voice.note}
    </p>
  );
}

/** Kicker: the album's subject in one word, in its accent. */
function Kicker({ album }: { album: Album }) {
  return (
    <p className="ph-label" style={{ color: album.canvas.accent }}>
      {album.voice.kicker}
    </p>
  );
}

/* ───────────────────────────────────────────────── Nocturne — the establishing shot */

/**
 * A frame from the album, dimmed almost to black and drifting very slowly, with
 * the title set low and heavy over it. It reads as the first thing you see when
 * your eyes adjust, which is the right way into seventy-five night photographs.
 */
export function VoidOverture({
  album,
  facts,
  cover,
}: {
  album: Album;
  facts: AlbumFacts;
  cover: Photo | null;
}) {
  return (
    <section className="relative flex h-[100svh] flex-col justify-end overflow-hidden px-6 pb-20 sm:px-12">
      {cover && (
        <div className="absolute inset-0" aria-hidden="true">
          <Image
            src={cover.src}
            alt=""
            fill
            sizes="100vw"
            priority
            className="ph-drift object-cover"
            style={{ opacity: 0.26 }}
          />
          {/* Crushes the frame into the page so there is no visible edge. */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, #000 6%, rgba(0,0,0,0.72) 48%, rgba(0,0,0,0.92) 100%)",
            }}
          />
        </div>
      )}

      <div className="relative max-w-4xl">
        <Kicker album={album} />

        <h1
          className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter-blur mt-5`}
          style={{
            fontSize: "clamp(3.25rem, 15vh, 10rem)",
            lineHeight: 0.86,
            letterSpacing: "-0.025em",
            color: album.canvas.ink,
          }}
        >
          {album.title}
        </h1>

        <div
          className="ph-rule-accent ph-draw mt-7 w-40"
          style={{ animationDelay: "700ms" }}
        />

        <p
          className="ph-enter mt-6 text-lg sm:text-xl"
          style={{
            animationDelay: "380ms",
            color: album.canvas.ink,
            opacity: 0.66,
          }}
        >
          {album.voice.subtitle}
        </p>

        <p
          className="ph-label ph-enter-fade mt-8"
          style={{ animationDelay: "900ms", color: album.canvas.inkMuted }}
        >
          {facts.afterDark} of {facts.count} after dark
          {facts.hourRange ? ` · ${facts.hourRange}` : ""}
        </p>
      </div>

      <ScrollCue album={album} label="Walk" />
    </section>
  );
}

/* ────────────────────────────────────────────────────── Relic — the catalogue page */

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

/**
 * Spell a count, because a catalogue says "thirty-nine objects" and not "39".
 * Falls back to digits above ninety-nine, which no album here reaches.
 */
function spellNumber(value: number): string {
  if (value < 20) return NUMBER_WORDS[value] ?? String(value);
  if (value < 100) {
    const tens = TENS[Math.floor(value / 10)];
    const units = value % 10;
    return units === 0 ? tens : `${tens}-${NUMBER_WORDS[units]}`;
  }
  return String(value);
}

/**
 * A title page rather than a photograph: ruled, centred, and set in a didone,
 * which is the face this kind of thing has been set in for two hundred years.
 * No cover image at all — a cabinet is opened, not previewed.
 */
export function ShelfOverture({
  album,
  facts,
}: {
  album: Album;
  facts: AlbumFacts;
}) {
  return (
    <section className="relative flex min-h-[88svh] flex-col items-center justify-center px-6 text-center">
      <p
        className="ph-label ph-enter-fade"
        style={{ color: album.canvas.accent }}
      >
        Catalogue
      </p>

      <div
        className="ph-double-rule ph-enter-fade mt-8 w-full max-w-xl"
        style={{ animationDelay: "200ms" }}
      />

      <h1
        className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter my-8`}
        style={{
          fontSize: "clamp(2.75rem, 11vh, 6.5rem)",
          lineHeight: 1,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: album.canvas.ink,
        }}
      >
        {album.title}
      </h1>

      <p
        className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter text-xl italic sm:text-2xl`}
        style={{
          animationDelay: "260ms",
          color: album.canvas.ink,
          opacity: 0.7,
        }}
      >
        {album.voice.subtitle}
      </p>

      <div
        className="ph-double-rule ph-enter-fade mt-8 w-full max-w-xl"
        style={{ animationDelay: "340ms" }}
      />

      <p
        className="ph-label ph-label-lg ph-enter-fade mt-8"
        style={{ animationDelay: "520ms", color: album.canvas.inkMuted }}
      >
        {spellNumber(facts.count)} {album.voice.unitPlural}
      </p>
      <p
        className="ph-label ph-enter-fade mt-3"
        style={{ animationDelay: "620ms", color: album.canvas.inkMuted, opacity: 0.7 }}
      >
        {facts.span}
      </p>

      <ScrollCue album={album} label="Open" />
    </section>
  );
}

/* ──────────────────────────────────────────────────────── Grit — the pasted band */

/**
 * A black band with the title knocked out of it at poster scale, the album's wall
 * text set beneath it, and a repeating strip of the album's own line along the top
 * edge like something printed on a hoarding. It stops short of a full screen
 * because the wall behind it should already be showing.
 *
 * Grit gets no separate wall-text panel: a paragraph on a quiet page between this
 * band and the pasted wall would be the one polite gesture in an album whose whole
 * argument is that it isn't polite. It goes on the band.
 */
export function TilesOverture({
  album,
  facts,
}: {
  album: Album;
  facts: AlbumFacts;
}) {
  const strip = `${album.title} · ${album.voice.subtitle} · `;

  return (
    <section
      className="relative overflow-hidden pt-14 sm:pt-12"
      style={{ background: album.canvas.surface }}
    >
      {/* Printed hoarding strip. Duplicated so the loop has no seam. */}
      <div
        className="flex overflow-hidden border-b py-2"
        style={{ borderColor: `${album.canvas.accent}55` }}
        aria-hidden="true"
      >
        <div className="ph-marquee flex shrink-0 whitespace-nowrap">
          {Array.from({ length: 2 }, (_, block) => (
            <span key={block} className="flex shrink-0">
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  className="ph-label px-3"
                  style={{ color: album.canvas.accent }}
                >
                  {strip}
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="flex min-h-[52svh] flex-col justify-end px-4 pb-8 pt-14 sm:px-6">
        <h1
          className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter`}
          style={{
            fontSize: "clamp(4.5rem, 21vw, 17rem)",
            lineHeight: 0.8,
            letterSpacing: "-0.015em",
            textTransform: "uppercase",
            color: "#F4F4F2",
          }}
        >
          {album.title}
        </h1>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          {/*
            The wall text, printed on the band rather than given a panel of its
            own. This is where the subtitle used to be repeated, which was
            redundant — the strip along the top is already saying it, twice a
            minute.
          */}
          <AlbumNote album={album} color="#F4F4F2" className="max-w-[48ch]" />

          <div className="flex items-stretch gap-4">
            <span
              className="ph-label flex items-center px-3 py-2"
              style={{ background: album.canvas.accent, color: "#fff" }}
            >
              {facts.count} {album.voice.unitPlural}
            </span>
            <span
              className="ph-label flex items-center"
              style={{ color: "#F4F4F2", opacity: 0.55 }}
            >
              {facts.years}
              {facts.focalRange ? ` · ${facts.focalRange}` : ""}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────────────────────────────────── Idyll — the half-title */

/**
 * A page you have to turn. Full viewport of paper, the title set light and very
 * large, an italic line under it, and a folio at the foot — everything a book
 * puts on its half-title and nothing else.
 */
export function SpreadOverture({
  album,
  facts,
}: {
  album: Album;
  facts: AlbumFacts;
}) {
  return (
    <section className="relative flex h-[100svh] flex-col items-center justify-center px-6 text-center">
      <Kicker album={album} />

      <h1
        className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter mt-6`}
        style={{
          fontSize: "clamp(4rem, 17vh, 11rem)",
          fontWeight: 300,
          lineHeight: 0.92,
          letterSpacing: "-0.01em",
          color: album.canvas.ink,
        }}
      >
        {album.title}
      </h1>

      <p
        className="ph-enter mt-6 text-2xl italic sm:text-[1.75rem]"
        style={{
          animationDelay: "280ms",
          fontFamily: "var(--font-ph-garamond-italic), Garamond, Georgia, serif",
          color: album.canvas.ink,
          opacity: 0.68,
        }}
      >
        {album.voice.subtitle}
      </p>

      <div
        className="ph-rule-accent ph-enter-fade mt-10 w-16"
        style={{ animationDelay: "520ms" }}
      />

      <p
        className="ph-label ph-enter-fade mt-10"
        style={{ animationDelay: "620ms", color: album.canvas.inkMuted }}
      >
        {spellNumber(facts.count)} {album.voice.unitPlural} · {facts.span}
      </p>

      <ScrollCue album={album} label="Turn" />
    </section>
  );
}
