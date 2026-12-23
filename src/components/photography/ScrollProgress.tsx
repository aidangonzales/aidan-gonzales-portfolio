"use client";

import { useEffect, useRef } from "react";

/**
 * How far through the album you are.
 *
 * A two-pixel hairline in the album's accent along the very top of the viewport.
 * Long albums need it — Nocturne is seventy-five frames with a lot of deliberate
 * emptiness between them, and without any indication of progress that emptiness
 * can read as the end of the page.
 *
 * Written to a transform from a rAF-throttled scroll listener rather than to
 * state, so it costs one style write per frame and never re-renders the album.
 */
export default function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    let frame: number | null = null;

    const paint = () => {
      frame = null;
      const span =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = span > 0 ? window.scrollY / span : 0;
      node.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`;
    };

    const request = () => {
      if (frame === null) frame = window.requestAnimationFrame(paint);
    };

    paint();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);

    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="ph-progress w-full"
      style={{ transform: "scaleX(0)" }}
      aria-hidden="true"
    />
  );
}
