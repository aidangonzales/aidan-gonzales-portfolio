"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";

import type { Album } from "@/data/photography";
import type { Photo } from "@/lib/photography";
import { exposureOf, whenOf } from "./ExifLine";
import { useMetadata } from "./MetadataProvider";

/**
 * Full-viewport viewer, shared by the albums you can click into.
 *
 * The veil is the album's own background rather than a generic black, blurred so
 * the page behind reads as a soft wash of the room you are still standing in.
 * Coming out of Relic's cabinet into a plain black overlay breaks the illusion
 * the album spent a whole page building.
 *
 * Behaviour:
 *  - Escape closes, arrow keys page, focus is trapped and restored to the
 *    thumbnail that opened it.
 *  - Swipe pages on touch.
 *  - The frames either side are fetched while you look at the current one, so
 *    paging is instant rather than a fade from nothing.
 *  - Photographs here are requested at higher quality than in the grids, because
 *    this is the one place they are shown large.
 */
export default function Lightbox({
  photos,
  album,
  index,
  onClose,
  onNavigate,
}: {
  photos: Photo[];
  album: Album;
  index: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const { showMetadata } = useMetadata();

  const isOpen = index !== null;
  const photo = isOpen ? photos[index] : null;

  const goPrevious = useCallback(() => {
    if (index === null) return;
    onNavigate((index - 1 + photos.length) % photos.length);
  }, [index, onNavigate, photos.length]);

  const goNext = useCallback(() => {
    if (index === null) return;
    onNavigate((index + 1) % photos.length);
  }, [index, onNavigate, photos.length]);

  // Remember and restore the trigger element.
  useEffect(() => {
    if (isOpen) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
      closeButtonRef.current?.focus();
    } else {
      previouslyFocused.current?.focus();
    }
  }, [isOpen]);

  // Lock background scrolling while open.
  useEffect(() => {
    if (!isOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrevious();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "Tab") {
        // Simple focus trap across the dialog's focusable controls.
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          "button, [href], [tabindex]:not([tabindex='-1'])",
        );
        if (!focusable || focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, goPrevious, goNext]);

  if (!isOpen || !photo) return null;

  // Neighbours, fetched quietly so paging does not start from an empty frame.
  const neighbours = [
    photos[(index - 1 + photos.length) % photos.length],
    photos[(index + 1) % photos.length],
  ].filter((neighbour) => neighbour && neighbour.id !== photo.id);

  const exposure = exposureOf(photo);
  const when = whenOf(photo);
  const unit = album.voice.unit.replace(/\.$/, "");

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.alt}. Use the arrow keys to move between photographs, Escape to close.`}
      className="ph-veil-in fixed inset-0 z-50 flex items-center justify-center px-4 py-16 sm:px-16"
      style={{
        // The album's own colour, nearly opaque, over a blur of the page behind.
        background: `${album.canvas.background}f2`,
        backdropFilter: "blur(28px) saturate(0.9)",
        WebkitBackdropFilter: "blur(28px) saturate(0.9)",
      }}
      onClick={(event) => {
        // Clicking the backdrop (not the photograph) closes.
        if (event.target === event.currentTarget) onClose();
      }}
      onTouchStart={(event) => {
        const touch = event.changedTouches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        if (!start) return;
        touchStart.current = null;

        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;

        // Horizontal, and clearly horizontal, so a scroll gesture isn't a page.
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx > 0) goPrevious();
        else goNext();
      }}
    >
      {neighbours.length > 0 && (
        <div className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
          {neighbours.map((neighbour) => (
            <Image
              key={neighbour.id}
              src={neighbour.src}
              alt=""
              aria-hidden="true"
              width={neighbour.width}
              height={neighbour.height}
              sizes="100vw"
              quality={90}
            />
          ))}
        </div>
      )}

      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        className="ph-label ph-underline absolute right-4 top-5 z-10 sm:right-8"
        style={{ color: album.canvas.ink }}
      >
        Close
      </button>

      <button
        type="button"
        onClick={goPrevious}
        aria-label="Previous photograph"
        className="absolute left-1 z-10 p-5 text-3xl leading-none opacity-45 transition-opacity duration-300 hover:opacity-100 sm:left-4"
        style={{ color: album.canvas.ink }}
      >
        <span aria-hidden="true">&#8592;</span>
      </button>

      <button
        type="button"
        onClick={goNext}
        aria-label="Next photograph"
        className="absolute right-1 z-10 p-5 text-3xl leading-none opacity-45 transition-opacity duration-300 hover:opacity-100 sm:right-4"
        style={{ color: album.canvas.ink }}
      >
        <span aria-hidden="true">&#8594;</span>
      </button>

      {/* Keyed so each photograph settles in rather than swapping in place. */}
      <figure key={photo.id} className="ph-lightbox-in relative m-0 max-h-full">
        <Image
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          sizes="(min-width: 640px) 90vw, 100vw"
          priority
          quality={90}
          className="max-h-[78svh] w-auto object-contain"
          style={{
            boxShadow: "0 40px 90px -50px rgba(0,0,0,0.95)",
          }}
        />
      </figure>

      {/* One line at the foot: where you are, and what it took. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-2 px-6 text-center">
        <span className="ph-label" style={{ color: album.canvas.accent }}>
          {unit} {String(index + 1).padStart(String(photos.length).length, "0")}
          <span style={{ color: album.canvas.inkMuted }}> / {photos.length}</span>
        </span>

        {(exposure || when) && (
          <span
            className="ph-label"
            style={{ color: album.canvas.inkMuted, opacity: 0.75 }}
          >
            {[exposure, when].filter(Boolean).join("   ·   ")}
          </span>
        )}

        {showMetadata && photo.meta.lens && (
          <span
            className="ph-label"
            style={{ color: album.canvas.inkMuted, opacity: 0.55 }}
          >
            {photo.meta.lens}
            {photo.meta.camera ? ` · ${photo.meta.camera}` : ""}
          </span>
        )}
      </div>
    </div>
  );
}
