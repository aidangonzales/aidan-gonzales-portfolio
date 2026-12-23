"use client";

import { useEffect, useRef } from "react";

/**
 * Nocturne's pointer light.
 *
 * A very soft cold pool that follows the cursor across the black. The album is
 * seventy-five photographs made after dark; giving the visitor a small amount of
 * light to move around with is the whole idea.
 *
 * Written straight to CSS custom properties from a single rAF, never to React
 * state — a pointermove handler that re-renders is a pointermove handler that
 * drops frames. Ignored entirely on touch devices, where there is no pointer to
 * follow, and for visitors who have asked for less motion.
 */
export default function Torch() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let frame: number | null = null;
    let x = 0;
    let y = 0;

    const paint = () => {
      frame = null;
      node.style.setProperty("--ph-x", `${x}px`);
      node.style.setProperty("--ph-y", `${y}px`);
      // Held back until the first movement so the light arrives with the cursor
      // rather than sitting in the middle of the screen on load.
      node.dataset.active = "true";
    };

    const onMove = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (frame === null) frame = window.requestAnimationFrame(paint);
    };

    const onLeave = () => {
      node.dataset.active = "false";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={ref} className="ph-torch" data-active="false" aria-hidden="true" />;
}
