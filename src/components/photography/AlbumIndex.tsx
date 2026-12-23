"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import {
  DISPLAY_FONT_CLASS,
  canvasLightness,
  mixHex,
  section,
  type Album,
} from "@/data/photography";
import type { AlbumWithPhotos } from "@/lib/photography";

/**
 * The way in.
 *
 * One screen, five titles, nothing that scrolls. Choosing an album is a single
 * decision, so it should be a single view — scrolling a list of five things is a
 * small failure of layout. Because nothing can scroll, everything is sized in
 * viewport units rather than a fixed type scale: the titles use `vh` so five of
 * them always fit, however short the window.
 *
 * The important decision here is that each title is set in its own album's
 * display face, at its own album's case and letterspacing. Five titles in one
 * typeface is a table of contents; five titles in five typefaces tells you,
 * before you have clicked anything, that these are five different places. The
 * page then commits to it: hovering a title brings that album's cover up behind
 * the list and washes the page with a fifth of that album's colour.
 *
 * The index stays a dim room throughout, and that is deliberate rather than
 * timid. It used to adopt the hovered album's background outright, which is fine
 * for the three dark albums and unusable for the other two — Grit's page is 46%
 * luminance and Idyll's 85%, against 0.2% here, so hovering either one flashed the
 * whole screen from near-black to near-white. A foyer stays dim; the rooms off it
 * are lit however they like. What identifies an album here is its typeface, its
 * accent, its kicker and its photograph, all of which survive intact. See
 * TINT_STRENGTH.
 *
 * At rest it shows a photograph too, which it did not used to. A photography
 * index whose first impression is five words on a black field is a menu, not
 * photography: the covers were all present in the markup and all held at zero
 * opacity until a pointer arrived, so a visitor who simply read the page saw no
 * work at all. Now the five covers cross-fade slowly behind the list until a
 * title is considered, at which point the cycle stops and hands over. The resting
 * palette stays neutral through all of it, so "nothing chosen yet" and "this one"
 * remain two clearly different states.
 *
 * Narrow viewports get five equal bands instead, each carrying its own cover.
 * Still one screen, still no scrolling.
 */

/**
 * Neutral page for the moment before anything is hovered.
 *
 * Also written out as `--ph-*` custom properties, because the stylesheet reaches
 * for the album accent for focus rings, selection and grain. Left undefined, a
 * keyboard visitor arriving at the index got the portfolio's burnt-orange ring
 * from globals.css — the one colour this section exists to get away from.
 */
const RESTING = {
  background: "#08080A",
  ink: "#EDEDED",
  inkMuted: "#6F6F72",
  accent: "#9A9A9E",
};

const RESTING_VARS = {
  "--ph-bg": RESTING.background,
  "--ph-ink": RESTING.ink,
  "--ph-ink-muted": RESTING.inkMuted,
  "--ph-accent": RESTING.accent,
  "--ph-surface": "#101014",
  "--ph-grain": "0.12",
  // On a near-black page, overlay grain composites to nothing. See GrainBlend.
  "--ph-grain-blend": "screen",
  "--ph-vignette": "0.45",
} as CSSProperties;

/** How long each cover holds before the next one fades up, at rest. */
const AMBIENT_INTERVAL_MS = 7200;

/**
 * How long the pointer must stay on a title before the page commits to it.
 *
 * Stops a drag down the list from firing all five albums in sequence. A deliberate
 * hover rests on a title for a good fraction of a second; a sweep is under about
 * 60ms per row. Keyboard focus is exempt — tabbing to a title is already a
 * deliberate act, and making it wait would feel broken.
 */
const HOVER_INTENT_MS = 140;

/**
 * How much of the album's own canvas colour the index takes on hover.
 *
 * ── why this is not 1 ──
 *
 * The index used to adopt the hovered album's background outright. That works for
 * the three dark albums and is a disaster for the other two: Grit's page is 46%
 * luminance and Idyll's is 85%, against 0.2% for the index at rest. Hovering either
 * one turned a near-black full-screen page near-white — measured as a 400-fold jump
 * in luminance. In a dark room that is painful, and it is painful on the *deliberate*
 * hover, which is the normal way to use this page.
 *
 * Two earlier attempts treated it as a timing problem — gating accidental hovers,
 * then stretching the fade for bright albums. Neither could work, because the
 * destination was the problem rather than the journey to it. Stretching the fade
 * only made the bright state take longer to arrive at.
 *
 * So the index is now a dim room in its own right and stays one. It takes a tenth of
 * the album's colour, which is enough for Idyll to read as warm and Grit as cool
 * neutral while the page stays unmistakably dark. The album's identity is still
 * carried, and carried better, by the things that were doing the work anyway: its
 * typeface, its accent, its kicker, and its photograph.
 *
 * The value was set by measurement, not by eye. At 0.2 the tint alone was putting
 * Idyll's page at 21% mean screen value against 3% at rest, making it by far the
 * largest remaining source of the brightening — more than the cover photograph was.
 * Verify with scripts/measure-flash.mjs, which reports the settled state of all five.
 */
const TINT_STRENGTH = 0.1;

/**
 * Cover opacity, eased down hard for the albums whose photographs are bright.
 *
 * With the page staying dim, the cover is the only remaining source of glare, and
 * it is a real one: Grit's are white concrete and Idyll's are open daylight, so at a
 * shared opacity those two settled two and a half times brighter than the other
 * three. The point of a hover here is to say *which album*, not to light the room,
 * so the goal is for all five to land in roughly one band of brightness and differ
 * by hue and subject instead.
 *
 * Album canvas lightness is the proxy for photograph brightness — the light-canvas
 * albums are the daylight ones — and the coefficient was set by measuring the
 * settled result of all five rather than by taste. See scripts/measure-flash.mjs.
 */
function coverOpacity(lightness: number): number {
  return 0.32 - 0.26 * lightness;
}

/** How each album's name is set: its face, its case, its spacing. */
function titleStyle(album: Album) {
  const { display } = album.voice;

  return {
    className: DISPLAY_FONT_CLASS[display],
    style: {
      textTransform: display === "didone" || display === "poster" ? "uppercase" : "none",
      letterSpacing:
        display === "didone" ? "0.07em" : display === "poster" ? "-0.01em" : "-0.025em",
      fontWeight: display === "garamond" ? 300 : 400,
      // Anton and Bodoni run larger at the same point size than the two book
      // faces, so the cap heights are matched here rather than left to chance.
      fontSize:
        display === "poster"
          ? "clamp(1.6rem, 7.4vh, 5rem)"
          : display === "didone"
            ? "clamp(1.6rem, 7.6vh, 5.1rem)"
            : "clamp(1.75rem, 8.6vh, 5.8rem)",
    } as React.CSSProperties,
  };
}

export default function AlbumIndex({
  albums,
  totals,
}: {
  albums: AlbumWithPhotos[];
  /** Whole-section facts, derived from every file in every album. */
  totals: { count: number; span: string; camera: string | null };
}) {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  /**
   * Pending hover, held until the pointer proves it meant it.
   *
   * Moving from one title to another replaces the pending album rather than
   * queueing a second one, so a sweep across all five resolves to at most the one
   * the pointer finished on — and to none at all if it kept going off the list.
   */
  const intentTimer = useRef<number | null>(null);

  const cancelIntent = useCallback(() => {
    if (intentTimer.current !== null) {
      window.clearTimeout(intentTimer.current);
      intentTimer.current = null;
    }
  }, []);

  const considerAlbum = useCallback(
    (slug: string) => {
      cancelIntent();
      intentTimer.current = window.setTimeout(() => {
        intentTimer.current = null;
        setActiveSlug(slug);
      }, HOVER_INTENT_MS);
    },
    [cancelIntent],
  );

  /** Used by the keyboard and by leaving the list, both of which are immediate. */
  const commitAlbum = useCallback(
    (slug: string | null) => {
      cancelIntent();
      setActiveSlug(slug);
    },
    [cancelIntent],
  );

  useEffect(() => cancelIntent, [cancelIntent]);

  /**
   * Which cover is showing while nothing is hovered.
   *
   * Paused whenever a title is under the pointer or focus — the cycle is there to
   * fill an empty moment, and continuing to shuffle covers underneath somebody who
   * is actively choosing would be noise. Visitors who ask for reduced motion get
   * the first cover and no cycle, which is still a photograph rather than a blank
   * field.
   */
  const [ambientIndex, setAmbientIndex] = useState(0);

  useEffect(() => {
    if (activeSlug !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      setAmbientIndex((current) => (current + 1) % albums.length);
    }, AMBIENT_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [activeSlug, albums.length]);

  /*
    The palette on hover.

    Only two things come from the album: a fifth of its canvas colour, and its
    accent. The ink deliberately does not change — an album whose own ink is
    near-black, as Idyll's and Grit's are, would be invisible on a page that stays
    dark, and keeping one ink for all five means the list's legibility does not
    depend on which title the pointer happens to be over.
  */
  const active = albums.find((album) => album.slug === activeSlug) ?? null;
  const palette = active
    ? {
        background: mixHex(
          RESTING.background,
          active.canvas.background,
          TINT_STRENGTH,
        ),
        ink: RESTING.ink,
        inkMuted: RESTING.inkMuted,
        accent: active.canvas.accent,
      }
    : RESTING;

  // Only used to hold bright covers back a little; see coverOpacity.
  const lightness = active ? canvasLightness(active) : 0;

  /*
    The index keeps its own texture tokens whichever album is being considered, and
    borrows only the accent.

    Spreading the album's own `canvasVars` here was wrong once the page stopped
    becoming the album: it set `--ph-grain-blend` from the album, so hovering Idyll
    asked for `multiply` — which composites to nothing on a dark page — and hovering
    Grit asked for `overlay`, which barely bites there either. The grain would
    quietly switch itself off on two of the five. See GrainBlend in the registry.
  */
  const indexVars = {
    ...RESTING_VARS,
    "--ph-accent": palette.accent,
  } as CSSProperties;

  /** The cover carrying the resting page, when no title is being considered. */
  const ambientSlug = activeSlug === null ? albums[ambientIndex]?.slug : null;

  /** Up and down walk the list, so the whole index is reachable from the keyboard. */
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();

      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (index + step + albums.length) % albums.length;
      linkRefs.current[next]?.focus();
    },
    [albums.length],
  );

  return (
    <div
      className="ph-root relative h-[100svh] overflow-hidden"
      style={{
        ...indexVars,
        background: palette.background,
        color: palette.ink,
        transition: "background-color 700ms ease-out, color 700ms ease-out",
      }}
    >

      {/* Cover atmosphere — pointer devices only. */}
      <div className="pointer-events-none absolute inset-0 hidden md:block">
        {/*
          One drifting stage carrying all five covers.

          The drift used to be a class toggled onto whichever cover was showing,
          which was the cause of the cover snapping back whenever you hovered a
          title and then left it. A CSS animation outranks an inline style for the
          property it animates, so the instant the class went on or came off, the
          transform jumped between the animation's opening frame (scale 1.02) and
          the inline hover value — a hard cut, with no transition able to smooth it
          because transitions do not fire when an animation is added or removed.

          Splitting the two apart fixes it by construction. This wrapper owns the
          drift and is never toggled, so nothing can interrupt it; each cover below
          owns only its opacity and its push-in, which are plain transitions. The
          two transforms compose through nesting instead of fighting over one
          element. It also collapses what would be five simultaneous animations
          into one.
        */}
        <div className="ph-ambient absolute inset-0">
          {albums.map((album, index) => {
            if (!album.cover) return null;

            const isActive = album.slug === activeSlug;
            const isAmbient = album.slug === ambientSlug;

            return (
              <Image
                key={album.slug}
                src={album.cover.src}
                alt=""
                aria-hidden="true"
                fill
                sizes="100vw"
                priority={index === 0}
                quality={90}
                className="object-cover"
                style={{
                  /*
                    Held further back at rest than under the pointer: at rest it is
                    the room's light, not the subject. And held back further still on
                    a light page — see coverOpacity.
                  */
                  opacity: isActive
                    ? coverOpacity(lightness)
                    : isAmbient
                      ? 0.22
                      : 0,
                  transform: isActive ? "scale(1.06)" : "scale(1)",
                  /*
                    The duration belongs to the *mode*, not to this particular cover.

                    Keying it off `isActive` meant the cover being left behind faded
                    out over 2.2s while the one being chosen arrived in 0.8s, so
                    moving between two titles put two photographs on screen at once
                    for well over a second — the smeared double-exposure that looked
                    like a glitch. Both sides of a handover now share the page's own
                    fade, so it reads as one gesture.

                    `transform` is given a duration in *both* branches. Leaving it out
                    of the resting branch was the second half of the snap-back: the
                    scale had nothing to animate on the way home and reverted in one
                    frame.
                  */
                  transition:
                    activeSlug !== null
                      ? "opacity 700ms ease-out, transform 9000ms cubic-bezier(0.16, 1, 0.3, 1)"
                      : "opacity 2200ms ease-in-out, transform 2600ms ease-out",
                }}
              />
            );
          })}
        </div>

        {/* Keeps type legible over any frame, in the active album's own colour. */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(100deg, ${palette.background} 0%, ${palette.background}d9 42%, ${palette.background}59 100%)`,
            transition: "background 700ms ease-out",
          }}
        />
      </div>

      <div className="ph-grain" aria-hidden="true" />

      <div className="relative z-10 flex h-full flex-col">
        {/*
          Masthead.

          An h1, which the page did not have — the section's only heading was a
          paragraph, so the index had no document outline at all. The album count
          that used to sit on the right has gone: the list numbers itself 01 to 05
          two inches below, and the name is worth more than a number a visitor can
          see for themselves.
        */}
        <div className="flex shrink-0 items-baseline justify-between gap-6 px-6 pt-7 sm:px-12 sm:pt-9">
          <h1 className="ph-label" style={{ color: palette.ink, opacity: 0.75 }}>
            Photographs
          </h1>
          <p
            className="ph-label"
            style={{
              color: palette.inkMuted,
              transition: "color 700ms ease-out",
            }}
          >
            {section.author}
          </p>
        </div>

        {/*
          Title list — pointer devices.

          Selection is *cleared* here rather than on each link. With an
          `onMouseLeave` per title, dragging the pointer from one title to the next
          crossed the 5.5vh gap between them, where nothing was hovered: the page
          dropped to neutral, the footer swapped back, the ambient cycle restarted,
          and then the next album arrived — a flicker through the resting state
          between every two albums. Leaving is only meaningful for the list as a
          whole, so the list is what listens for it.

          `onBlur` does the same job for the keyboard, and checks where focus went:
          tabbing from one title to the next must not read as leaving.
        */}
        <ul
          className="hidden flex-1 flex-col justify-center gap-[5.5vh] px-6 sm:px-12 md:flex"
          onMouseLeave={() => commitAlbum(null)}
          onBlur={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
              return;
            }
            commitAlbum(null);
          }}
        >
          {albums.map((album, index) => {
            const face = titleStyle(album);
            const isActive = album.slug === activeSlug;

            return (
              <li key={album.slug} className="ph-enter" style={{ animationDelay: `${120 + index * 90}ms` }}>
                <Link
                  ref={(node) => {
                    linkRefs.current[index] = node;
                  }}
                  href={`/photography/${album.slug}`}
                  // Pointer waits out HOVER_INTENT_MS; focus does not.
                  onMouseEnter={() => considerAlbum(album.slug)}
                  onFocus={() => commitAlbum(album.slug)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  className="group flex items-baseline gap-7"
                  style={{
                    color: palette.ink,
                    opacity:
                      activeSlug === null || isActive ? 1 : 0.28,
                    transform: isActive ? "translateX(0.75rem)" : "none",
                    transition: "opacity 420ms ease-out, transform 620ms cubic-bezier(0.16, 1, 0.3, 1), color 700ms ease-out",
                  }}
                >
                  <span
                    className="ph-label w-8 shrink-0"
                    style={{
                      color: isActive ? album.canvas.accent : palette.inkMuted,
                      transition: "color 420ms ease-out",
                    }}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className="relative">
                    <span
                      className={`${face.className} block leading-[0.95]`}
                      style={face.style}
                    >
                      {album.title}
                    </span>

                    {/* Rule draws itself under the album being considered. */}
                    <span
                      className="absolute -bottom-2 left-0 right-0 block h-px origin-left"
                      style={{
                        background: album.canvas.accent,
                        transform: isActive ? "scaleX(1)" : "scaleX(0)",
                        transition:
                          "transform 620ms cubic-bezier(0.16, 1, 0.3, 1)",
                      }}
                      aria-hidden="true"
                    />
                  </span>

                  <span
                    className="ph-label ml-auto flex items-baseline gap-5"
                    style={{
                      color: palette.inkMuted,
                      transition: "color 700ms ease-out",
                    }}
                  >
                    <span className="hidden lg:inline">{album.voice.kicker}</span>
                    <span
                      style={{
                        color: isActive ? album.canvas.accent : palette.inkMuted,
                        transition: "color 420ms ease-out",
                      }}
                    >
                      {album.photos.length}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Equal bands — narrow viewports. Five covers, one screen, no scrolling. */}
        <ul className="flex flex-1 flex-col md:hidden">
          {albums.map((album, index) => {
            const face = titleStyle(album);

            return (
              <li key={album.slug} className="relative flex-1 overflow-hidden">
                <Link
                  href={`/photography/${album.slug}`}
                  className="absolute inset-0 block"
                >
                  {album.cover && (
                    <Image
                      src={album.cover.src}
                      alt=""
                      aria-hidden="true"
                      fill
                      sizes="100vw"
                      className="object-cover"
                      priority={index === 0}
                    />
                  )}

                  {/* Tinted toward the album's own canvas rather than plain black. */}
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(90deg, ${album.canvas.background}e6 0%, ${album.canvas.background}a6 100%)`,
                    }}
                  />

                  <div className="absolute inset-0 flex items-center gap-4 px-5">
                    <span
                      className="ph-label"
                      style={{ color: album.canvas.accent }}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <span
                      className={`${face.className} leading-none`}
                      style={{
                        ...face.style,
                        fontSize: "clamp(1.75rem, 6.2vh, 3rem)",
                        color: album.canvas.ink,
                      }}
                    >
                      {album.title}
                    </span>

                    <span
                      className="ph-label ml-auto"
                      style={{ color: album.canvas.inkMuted }}
                    >
                      {album.photos.length}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        {/*
          Narrow-viewport foot. One line, because the five bands above have already
          claimed the screen and this must not push them into a scroll. The name
          matters more here than anywhere: on a phone the bands fill the frame and
          there is no room for the intro, so this is the only thing on the page that
          says a person made it.
        */}
        <div className="flex shrink-0 items-baseline justify-between gap-4 px-5 pb-5 pt-4 md:hidden">
          <p className="ph-label" style={{ color: RESTING.ink, opacity: 0.7 }}>
            {section.author}
          </p>
          <p className="ph-label" style={{ color: RESTING.inkMuted }}>
            {totals.count} photographs
          </p>
        </div>

        {/*
          Foot of the page. Shows the authored intro until an album is under the
          pointer, then that album's own line — so the space does two jobs and the
          page still never scrolls.

          The resting line used to be "Five albums, five different rooms", which is
          the art direction describing its own achievement. A visitor does not need
          to be told the rooms are different; they can see five typefaces. What they
          have no way of knowing is why any of it is here, so that is what the line
          says now.

          ── why both states are always in the DOM ──

          This is what was moving the page on hover, and it was not the titles.

          Swapping the text meant swapping a three-line paragraph for a one-line
          album subtitle. This row is `shrink-0` inside a full-height column whose
          title list is `flex-1` and vertically centred, so the row losing two lines
          of height handed them straight to the list, and all five titles slid down —
          then back up again on mouse-out. The titles themselves never had a layout
          animation; the footer was pushing them.

          So both lines are now rendered permanently, stacked in one grid cell, and
          only their opacity changes. The cell is as tall as the taller of the two
          whatever is showing, so the row has a fixed height, the list never
          re-centres, and the change of text is a cross-fade rather than a reflow.

          One thing to be careful of when editing the copy: below about 1100px these
          lines wrap, and the row only stays a constant height because the whole-
          section totals line is the longest of the six possible strings and so sets
          the height on its own. Measured stable from 768 to 1512px. If the totals
          line is ever shortened, or an album's line lengthened past it, the cell
          could become taller for some albums than others and the shifting would
          come back at narrow widths — scripts/check-hover-stability.mjs catches it.
        */}
        <div className="hidden shrink-0 items-end justify-between gap-8 px-6 pb-8 sm:px-12 sm:pb-10 md:flex">
          <div className="grid max-w-md">
            <p
              className="col-start-1 row-start-1 text-sm leading-relaxed"
              style={{
                color: palette.ink,
                opacity: active ? 0 : 0.6,
                transition: "color 700ms ease-out, opacity 420ms ease-out",
              }}
            >
              {section.intro}
            </p>

            {/*
              Hidden from assistive tech rather than swapped in: the intro above is
              the page's actual copy, and this is a flourish that repeats what the
              album page says anyway. Announcing whichever title the pointer happens
              to be resting on would be noise.
            */}
            <p
              aria-hidden="true"
              className="col-start-1 row-start-1 text-sm leading-relaxed"
              style={{
                color: palette.ink,
                opacity: active ? 0.55 : 0,
                transition: "color 700ms ease-out, opacity 420ms ease-out",
              }}
            >
              {active?.voice.subtitle ?? ""}
            </p>
          </div>

          {/* Same treatment: the two fact lines differ in length and would reflow. */}
          <div className="grid justify-items-end text-right">
            <p
              className="ph-label col-start-1 row-start-1"
              style={{
                color: palette.inkMuted,
                opacity: active ? 0 : 1,
                transition: "color 700ms ease-out, opacity 420ms ease-out",
              }}
            >
              {[`${totals.count} photographs`, totals.span, totals.camera]
                .filter(Boolean)
                .join("   ·   ")}
            </p>

            <p
              aria-hidden="true"
              className="ph-label col-start-1 row-start-1"
              style={{
                color: palette.inkMuted,
                opacity: active ? 1 : 0,
                transition: "color 700ms ease-out, opacity 420ms ease-out",
              }}
            >
              {active
                ? [
                    `${active.facts.count} ${active.voice.unitPlural}`,
                    active.facts.span,
                    active.facts.lenses.slice(0, 2).join(" · "),
                  ]
                    .filter(Boolean)
                    .join("   ·   ")
                : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
