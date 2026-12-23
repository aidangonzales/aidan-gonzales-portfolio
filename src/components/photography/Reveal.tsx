"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { AlbumMotion } from "@/data/photography";

/**
 * Scroll reveals.
 *
 * Photographs arrive rather than appear. Each album has its own arrival — a
 * print settling out of darkness, an object lifting onto a shelf, a hard cut
 * onto a wall — declared once in the album registry and expressed in CSS by
 * `data-motion`. This file only decides *when*.
 *
 * Two things matter for a page carrying seventy-five photographs:
 *
 * 1. One IntersectionObserver, shared. Seventy-five observers, each with its own
 *    callback, is measurable overhead for something that could be one.
 * 2. Unobserve on arrival. A revealed photograph never hides again, so there is
 *    nothing left to watch.
 */

type Entry = (isIntersecting: boolean) => void;

/** One observer per root margin, shared by every element that asked for it. */
const observers = new Map<string, IntersectionObserver>();
const callbacks = new WeakMap<Element, Entry>();

function getObserver(rootMargin: string): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;

  const existing = observers.get(rootMargin);
  if (existing) return existing;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        callbacks.get(entry.target)?.(true);
      });
    },
    { rootMargin, threshold: 0.01 },
  );

  observers.set(rootMargin, observer);
  return observer;
}

/**
 * True once the element has been scrolled into view, and true forever after.
 *
 * Falls back to true immediately where IntersectionObserver is unavailable, so
 * the content is never left hidden by a missing API.
 */
export function useInView<T extends Element>(
  rootMargin = "0px 0px -12% 0px",
): [(node: T | null) => void, boolean] {
  const [inView, setInView] = useState(false);
  const observed = useRef<Element | null>(null);

  const ref = useCallback(
    (node: T | null) => {
      const observer = getObserver(rootMargin);

      if (observed.current) {
        observer?.unobserve(observed.current);
        callbacks.delete(observed.current);
        observed.current = null;
      }

      if (!node) return;

      if (!observer) {
        setInView(true);
        return;
      }

      callbacks.set(node, () => {
        setInView(true);
        observer.unobserve(node);
        callbacks.delete(node);
      });

      observed.current = node;
      observer.observe(node);
    },
    [rootMargin],
  );

  // Elements already on screen at first paint should not wait for a scroll.
  useEffect(() => {
    if (inView) return;
    const node = observed.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) setInView(true);
  }, [inView]);

  return [ref, inView];
}

export default function Reveal({
  motion,
  children,
  className = "",
  style,
  delay = 0,
  rootMargin,
  as = "div",
}: {
  motion: AlbumMotion;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Stagger, in milliseconds. Used for runs of small items, not for full frames. */
  delay?: number;
  rootMargin?: string;
  as?: "div" | "figure" | "li" | "section" | "span";
}) {
  const [ref, inView] = useInView<HTMLElement>(rootMargin);

  // All five tags take the same attributes, so one of them stands in for the
  // element type. This keeps the component polymorphic without `any`.
  const Tag = as as "div";

  return (
    <Tag
      ref={ref}
      className={`ph-reveal ${className}`}
      data-motion={motion}
      data-in={inView ? "true" : "false"}
      style={delay ? { ...style, transitionDelay: `${delay}ms` } : style}
    >
      {children}
    </Tag>
  );
}
