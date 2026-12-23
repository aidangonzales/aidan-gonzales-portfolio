"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DISPLAY_FONT_CLASS, type Album } from "@/data/photography";
import type { AlbumFacts, Photo } from "@/lib/photography";
import { frameWidth } from "@/lib/frame";
import PhotoFrame from "../PhotoFrame";
import Lightbox from "../Lightbox";
import Reveal from "../Reveal";
import ExifLine from "../ExifLine";
import { AlbumNote } from "../Overture";

/**
 * Us — the roll.
 *
 * The only album that moves sideways, because a roll of film is a sequence before
 * it is a set of pictures. It is presented as the object it came off: perforated
 * rails top and bottom, frames separated by rebate lines, edge printing along the
 * top in the amber of exposed leader, and a numbered leader panel where the roll
 * starts. The rails and the printing live *inside* the scroller, so they travel
 * with the film rather than sitting over it like a gate.
 *
 * Every photograph is the same print size, so a portrait stands taller than a
 * landscape rather than being squeezed to match it — frames laid along a strip,
 * not stretched to fit one.
 *
 * The strip claims the whole viewport and carries its own title, so there is no
 * vertical scrolling to get through first: the wheel is captured from the very
 * first notch and turned into sideways travel, and capture is released once the
 * roll runs out, which is how you reach the rest of the page.
 *
 * Two things had to be got right for the scrolling to behave at all, and both are
 * easy to undo by accident:
 *
 * 1. No scroll snapping. `scroll-snap-type: mandatory` fights programmatic
 *    scrolling — the browser pulls back to the nearest snap point and small wheel
 *    deltas are swallowed, so the strip appears not to move.
 * 2. No React state during scrolling. The progress rule and frame counter are
 *    written straight to the DOM from a rAF callback; putting them in state
 *    re-rendered every photograph on every scroll event.
 *
 * Narrow viewports get a vertical strip instead — forcing sideways scrolling on a
 * phone fights the platform — but keep the rails, the rebates and the numbering,
 * so it is still recognisably the same roll.
 */

/** Long edge of every frame, sized to sit inside the strip's share of the screen. */
const LONG_EDGE = "min(46vh, 42vw)";
/**
 * Wheel movement is amplified before it reaches the strip. A 35-frame roll is many
 * thousands of pixels wide, and at 1:1 a notch of the wheel barely shifts it.
 */
const WHEEL_GAIN = 2.4;

export default function FilmstripLayout({
  album,
  photos,
  facts,
}: {
  album: Album;
  photos: Photo[];
  facts: AlbumFacts;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Mirrored into a ref so the wheel handler can read the current value without
  // being torn down and resubscribed every time the lightbox opens or closes.
  const openIndexRef = useRef<number | null>(null);

  const digits = String(photos.length).length;

  useEffect(() => {
    openIndexRef.current = openIndex;
  }, [openIndex]);

  /** Write position indicators straight to the DOM — no re-render. */
  const paintPosition = useCallback(() => {
    rafRef.current = null;

    const scroller = scrollerRef.current;
    if (!scroller) return;

    const span = scroller.scrollWidth - scroller.clientWidth;
    const ratio = span > 0 ? scroller.scrollLeft / span : 0;

    if (barRef.current) {
      barRef.current.style.width = `${Math.max(2, ratio * 100)}%`;
    }

    if (counterRef.current) {
      const frame = Math.min(
        photos.length,
        Math.round(ratio * (photos.length - 1)) + 1,
      );
      const label = String(frame).padStart(digits, "0");
      if (counterRef.current.textContent !== label) {
        counterRef.current.textContent = label;
      }
    }

    if (hintRef.current && scroller.scrollLeft > 8) {
      hintRef.current.style.opacity = "0";
    }
  }, [photos.length, digits]);

  const requestPaint = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(paintPosition);
  }, [paintPosition]);

  /** Move roughly one frame. */
  const page = useCallback((direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left: direction * scroller.clientWidth * 0.5,
      behavior: "smooth",
    });
  }, []);

  /**
   * Wheel capture, on the window rather than the strip so it works wherever the
   * pointer happens to be — including on the very first scroll, before anything
   * has been hovered.
   */
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      // The lightbox owns input while it is open.
      if (openIndexRef.current !== null) return;

      const section = sectionRef.current;
      const scroller = scrollerRef.current;
      if (!section || !scroller) return;

      // Only while the strip is the thing filling the screen.
      const rect = section.getBoundingClientRect();
      const engaged = rect.top <= 1 && rect.bottom >= window.innerHeight - 1;
      if (!engaged) return;

      const delta =
        Math.abs(event.deltaY) > Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      if (delta === 0) return;

      const span = scroller.scrollWidth - scroller.clientWidth;
      if (span <= 0) return;

      const atStart = scroller.scrollLeft <= 0;
      const atEnd = scroller.scrollLeft >= span - 1;

      // Hand the gesture back to the page at either end of the roll, so the rest
      // of the page stays reachable.
      if ((delta < 0 && atStart) || (delta > 0 && atEnd)) return;

      event.preventDefault();
      scroller.scrollLeft += delta * WHEEL_GAIN;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    scroller.addEventListener("scroll", requestPaint, { passive: true });
    window.addEventListener("resize", requestPaint);
    requestPaint();

    return () => {
      scroller.removeEventListener("scroll", requestPaint);
      window.removeEventListener("resize", requestPaint);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [requestPaint]);

  // Arrow keys walk the strip, unless the lightbox owns them.
  useEffect(() => {
    if (openIndex !== null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        page(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        page(-1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [page, openIndex]);

  /** Manufacturer text along the rebate, built from what the files report. */
  const edgePrint = [
    album.title.toUpperCase(),
    facts.cameras[0]?.replace(/^SONY\s+/i, "") ?? null,
    facts.isoRange ? `ISO ${facts.isoRange}` : null,
    facts.years,
  ]
    .filter(Boolean)
    .join("   ·   ");

  return (
    <>
      {/* Full-viewport strip — medium viewports and up. */}
      <section
        ref={sectionRef}
        className="relative hidden h-[100svh] flex-col md:flex"
      >
        <div className="flex shrink-0 items-end justify-between gap-8 px-[6vw] pb-7 pt-24">
          <div>
            <p className="ph-label" style={{ color: album.canvas.accent }}>
              {album.voice.kicker}
            </p>
            <h1
              className={`${DISPLAY_FONT_CLASS[album.voice.display]} ph-enter mt-3`}
              style={{
                fontSize: "clamp(2.75rem, 7vh, 5rem)",
                lineHeight: 0.9,
                letterSpacing: "-0.02em",
                color: album.canvas.ink,
              }}
            >
              {album.title}
            </h1>
          </div>

          <p
            className="ph-enter mb-2 max-w-sm text-right text-base"
            style={{
              animationDelay: "260ms",
              color: album.canvas.ink,
              opacity: 0.6,
            }}
          >
            {album.voice.subtitle}
          </p>
        </div>

        <div
          ref={scrollerRef}
          tabIndex={0}
          role="group"
          aria-label={`${album.title} filmstrip, ${photos.length} photographs. Scroll or use the left and right arrow keys to move along the strip.`}
          className="no-scrollbar flex flex-1 items-center overflow-x-auto overflow-y-hidden"
        >
          {/*
            The whole roll is one `max-content` column, so the perforations and
            the edge printing are as wide as the film and travel with it.
          */}
          <div className="ph-strip flex w-max flex-col justify-center">
            <div className="ph-sprockets w-full" aria-hidden="true" />

            {/*
              Edge printing, repeated down the length of the roll. Absolutely
              positioned inside a clipping band so its own length never decides
              how wide the roll is — that is the frames' job.
            */}
            <div className="relative h-4 w-full overflow-hidden" aria-hidden="true">
              <div className="ph-edge-print absolute left-0 top-0 flex whitespace-nowrap">
                {Array.from({ length: photos.length + 4 }, (_, i) => (
                  <span key={i} className="px-6">
                    {edgePrint}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center">
              {/*
                Exposed leader: where the roll starts, and where this album's wall
                text is printed. The leader is the one part of Us that is not a
                photograph, so it is the only place the paragraph can go without
                either interrupting the sequence or being stranded on a panel above
                the strip that nobody would scroll back up to.
              */}
              <div
                className="flex shrink-0 flex-col justify-center gap-4 px-[6vw]"
                style={{ width: "46vw" }}
              >
                <span
                  className="ph-label"
                  style={{ color: album.canvas.accent }}
                >
                  Start of roll
                </span>
                <span
                  className={DISPLAY_FONT_CLASS[album.voice.display]}
                  style={{
                    fontSize: "clamp(2rem, 5vh, 3.5rem)",
                    lineHeight: 1,
                    color: album.canvas.ink,
                    opacity: 0.9,
                  }}
                >
                  {photos.length} frames
                </span>

                <AlbumNote album={album} className="max-w-[38ch]" />

                <span
                  className="ph-label"
                  style={{ color: album.canvas.inkMuted }}
                >
                  {facts.span}
                </span>
              </div>

              {photos.map((photo, index) => (
                <div key={photo.id} className="flex shrink-0 items-stretch">
                  <div className="ph-rebate" aria-hidden="true" />

                  {/*
                    Frames arrive from the right as the film winds on, which is
                    what this album's `pan` motion is for. An IntersectionObserver
                    accounts for clipping by the scroller, so a frame reveals when
                    it reaches the visible part of the strip rather than on load.
                  */}
                  <Reveal
                    motion={album.motion}
                    className="flex shrink-0 flex-col items-center gap-2 px-3 py-3"
                    style={{
                      width: `calc(${frameWidth(photo, LONG_EDGE)} + 1.5rem)`,
                    }}
                    rootMargin="0px 5% 0px 0px"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIndex(index)}
                      aria-label={`Open ${photo.alt}`}
                      className="block w-full transition-opacity duration-300 hover:opacity-85"
                    >
                      <PhotoFrame
                        photo={photo}
                        sizes="(min-width: 768px) 42vh, 90vw"
                        priority={index < 3}
                      >
                        <ExifLine
                          photo={photo}
                          album={album}
                          mode="scrim"
                          className="text-[9px]"
                        />
                      </PhotoFrame>
                    </button>

                    {/* Frame number and time, printed on the rebate. */}
                    <span
                      className="ph-label self-start"
                      style={{ color: album.canvas.accent, opacity: 0.7 }}
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(digits, "0")}
                      {photo.meta.takenAt ? (
                        <span style={{ color: album.canvas.inkMuted }}>
                          {"  "}
                          {photo.meta.takenAt}
                        </span>
                      ) : null}
                    </span>
                  </Reveal>
                </div>
              ))}

              {/* End of roll. */}
              <div
                className="flex shrink-0 flex-col justify-center gap-3 px-[6vw]"
                style={{ width: "26vw" }}
              >
                <span
                  className="ph-label"
                  style={{ color: album.canvas.accent }}
                >
                  End of roll
                </span>
                <span
                  className="ph-label"
                  style={{ color: album.canvas.inkMuted }}
                >
                  Keep scrolling
                </span>
              </div>
            </div>

            <div className="ph-sprockets w-full" aria-hidden="true" />
          </div>
        </div>

        {/* Arrows, always visible so the axis of travel is never in doubt. */}
        <button
          type="button"
          onClick={() => page(-1)}
          aria-label="Previous photographs"
          className="absolute left-2 top-1/2 -translate-y-1/2 p-4 text-2xl opacity-45 transition-opacity hover:opacity-100"
          style={{ color: album.canvas.ink }}
        >
          <span aria-hidden="true">&#8592;</span>
        </button>
        <button
          type="button"
          onClick={() => page(1)}
          aria-label="Next photographs"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-4 text-2xl opacity-45 transition-opacity hover:opacity-100"
          style={{ color: album.canvas.ink }}
        >
          <span aria-hidden="true">&#8594;</span>
        </button>

        {/* Position in the roll. */}
        <div className="flex shrink-0 items-center gap-4 px-[6vw] pb-10 pt-5">
          <span
            ref={counterRef}
            className="ph-label"
            style={{ color: album.canvas.accent }}
          >
            {String(1).padStart(digits, "0")}
          </span>

          <div
            className="h-px flex-1"
            style={{ background: `${album.canvas.inkMuted}44` }}
          >
            <div
              ref={barRef}
              className="h-px"
              style={{ width: "2%", background: album.canvas.accent }}
            />
          </div>

          <span className="ph-label" style={{ color: album.canvas.inkMuted }}>
            {photos.length}
          </span>
        </div>

        {/* One-time nudge, retired as soon as the strip moves. */}
        <div
          ref={hintRef}
          className="ph-label pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 transition-opacity duration-500"
          style={{ color: album.canvas.inkMuted, opacity: 0.7 }}
        >
          Scroll to wind on <span aria-hidden="true">&#8594;</span>
        </div>
      </section>

      {/* Vertical strip — narrow viewports. */}
      <div className="md:hidden">
        <div className="px-5 pb-8 pt-24">
          <p className="ph-label" style={{ color: album.canvas.accent }}>
            {album.voice.kicker}
          </p>
          <h1
            className={`${DISPLAY_FONT_CLASS[album.voice.display]} mt-3`}
            style={{
              fontSize: "clamp(2.5rem, 13vw, 4rem)",
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
              color: album.canvas.ink,
            }}
          >
            {album.title}
          </h1>
          <p
            className="mt-4 text-base"
            style={{ color: album.canvas.ink, opacity: 0.6 }}
          >
            {album.voice.subtitle}
          </p>

          {/*
            The vertical strip has no leader panel to print on, so the wall text
            goes here instead — still ahead of the first frame, which is the part
            that matters.
          */}
          <AlbumNote album={album} className="ph-wall-text mt-6" />
        </div>

        <div className="ph-strip">
          <div className="ph-sprockets w-full" aria-hidden="true" />

          <div className="flex flex-col gap-8 px-4 py-6">
            {photos.map((photo, index) => (
              <Reveal key={photo.id} motion={album.motion}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(index)}
                  aria-label={`Open ${photo.alt}`}
                  className="block w-full"
                >
                  <PhotoFrame photo={photo} sizes="92vw" priority={index === 0}>
                    <ExifLine photo={photo} album={album} mode="scrim" />
                  </PhotoFrame>
                </button>

                <span
                  className="ph-label mt-2 block"
                  style={{ color: album.canvas.accent, opacity: 0.7 }}
                  aria-hidden="true"
                >
                  {String(index + 1).padStart(digits, "0")}
                  {photo.meta.takenAt ? (
                    <span style={{ color: album.canvas.inkMuted }}>
                      {"  "}
                      {photo.meta.takenAt}
                    </span>
                  ) : null}
                </span>
              </Reveal>
            ))}
          </div>

          <div className="ph-sprockets w-full" aria-hidden="true" />
        </div>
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
