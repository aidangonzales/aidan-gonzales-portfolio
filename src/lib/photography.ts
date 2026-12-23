import "server-only";

import fs from "node:fs";
import path from "node:path";

import { readJpegMeta, type JpegMeta } from "@/lib/jpeg";
import { albums, type Album, type AlbumSlug } from "@/data/photography";

/**
 * Server-only photo discovery.
 *
 * Photographs are found by scanning `public/photography/<album>/`. There is no
 * manifest: dropping a .jpg into an album folder is all that's needed. Every
 * derived property (orientation, aspect ratio, camera settings, time of night,
 * tilt angle) is computed from the file itself, so adding photos never requires
 * code changes.
 *
 * The scan runs at build time because the album routes are statically rendered.
 */

const PHOTO_ROOT = path.join(process.cwd(), "public", "photography");
const IMAGE_PATTERN = /\.jpe?g$/i;
/** A file with this name becomes the album cover instead of the first photo. */
const COVER_FILENAME = "cover.jpg";

export type Photo = {
  /** Stable id, unique within its album (the filename without extension). */
  id: string;
  /** Public URL, e.g. /photography/nocturne/DSC00017.jpg */
  src: string;
  width: number;
  height: number;
  orientation: "portrait" | "landscape";
  /** Zero-based position in the album, so layouts can label frames. */
  index: number;
  /**
   * Deterministic rotation in degrees, derived from the filename. Layouts that
   * tilt photographs use this so a given photo always leans the same way and
   * new files need no configuration.
   */
  tilt: number;
  meta: Omit<JpegMeta, "width" | "height">;
  alt: string;
};

/**
 * Facts about an album, read out of its files. Nothing here is authored, which
 * is the point: the colophon on each album page is true by construction and
 * stays true when photographs are added or removed.
 */
export type AlbumFacts = {
  count: number;
  portraits: number;
  landscapes: number;
  /** e.g. "December 2025 — July 2026", or a single month if that's all there is. */
  span: string;
  /** Raw bounds, so callers can combine albums without re-parsing labels. */
  firstDate: string | null;
  lastDate: string | null;
  /** e.g. "2025–26" for tight display. */
  years: string;
  cameras: string[];
  /** Shortened lens names, most-used first. */
  lenses: string[];
  /** e.g. "16–50mm" */
  focalRange: string | null;
  /** e.g. "f/1.8–f/11" */
  apertureRange: string | null;
  /** e.g. "100–6400" */
  isoRange: string | null;
  /** Frames made between 19:00 and 05:59. */
  afterDark: number;
  /** Earliest and latest clock times, e.g. "21:04 — 04:12" (night-aware order). */
  hourRange: string | null;
};

export type AlbumWithPhotos = Album & {
  photos: Photo[];
  cover: Photo | null;
  facts: AlbumFacts;
};

/** Preset tilt angles, paired so neighbours lean opposite ways. */
const TILT_ANGLES = [3.5, 6, 9.5, 13, 16.5];

/**
 * Small, stable string hash (FNV-1a). Used instead of `Math.random` so layout
 * is reproducible across builds, machines, and server/client renders.
 */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Derive a tilt angle from a filename, avoiding a repeat of the previous
 * photo's angle so runs of images don't lean identically.
 */
function deriveTilt(id: string, previousTilt: number | null): number {
  const hash = hashString(id);
  const magnitudeIndex = hash % TILT_ANGLES.length;
  const sign = (hash >>> 8) % 2 === 0 ? 1 : -1;

  let tilt = TILT_ANGLES[magnitudeIndex] * sign;

  if (previousTilt !== null && tilt === previousTilt) {
    // Shift to the next magnitude and flip, keeping it deterministic.
    const nextIndex = (magnitudeIndex + 1) % TILT_ANGLES.length;
    tilt = TILT_ANGLES[nextIndex] * -sign;
  }

  return tilt;
}

/**
 * Human-readable alt text. Without a manifest there is nothing descriptive to
 * draw on, so this states what the image is, where it sits, and — when the file
 * knows — when it was made. Meaningful per-photo descriptions would need an
 * opt-in sidecar; this is the honest fallback rather than inventing detail.
 */
function buildAlt(
  album: Album,
  index: number,
  total: number,
  meta: Partial<JpegMeta>,
): string {
  const when = meta.takenOn
    ? meta.takenAt
      ? `, ${meta.takenOn} at ${meta.takenAt}`
      : `, ${meta.takenOn}`
    : "";
  return `${album.title} — photograph ${index + 1} of ${total}${when}`;
}

function readAlbumDirectory(slug: AlbumSlug): string[] {
  const dir = path.join(PHOTO_ROOT, slug);

  let entries: string[];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    // An album folder that doesn't exist yet is simply empty.
    return [];
  }

  return entries
    .filter((name) => IMAGE_PATTERN.test(name))
    .sort((a, b) => a.localeCompare(b, "en"));
}

function toPhoto(
  album: Album,
  filename: string,
  index: number,
  total: number,
  previousTilt: number | null,
): Photo | null {
  const absolute = path.join(PHOTO_ROOT, album.slug, filename);

  let meta: JpegMeta | null = null;
  try {
    meta = readJpegMeta(fs.readFileSync(absolute));
  } catch {
    meta = null;
  }

  // Without dimensions the image cannot be laid out without causing shift, so
  // skip it rather than guessing an aspect ratio.
  if (!meta) return null;

  const { width, height, ...camera } = meta;
  const id = filename.replace(IMAGE_PATTERN, "");

  return {
    id,
    src: `/photography/${album.slug}/${filename}`,
    width,
    height,
    orientation: height > width ? "portrait" : "landscape",
    index,
    tilt: deriveTilt(id, previousTilt),
    meta: camera,
    alt: buildAlt(album, index, total, meta),
  };
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2026-04-22" -> "April 2026" */
function monthLabel(date: string): string {
  const [year, month] = date.split("-");
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : year;
}

/**
 * "December 2025 — July 2026", collapsing to a single month when both bounds
 * fall in one. Exported so the index can label the whole section the same way an
 * album labels itself.
 */
export function formatSpan(first: string | null, last: string | null): string {
  if (!first || !last) return "Undated";
  const start = monthLabel(first);
  const end = monthLabel(last);
  return start === end ? start : `${start} — ${end}`;
}

/**
 * Lens names as printed by the camera are full of marketing: "FE 28mm F2",
 * "TAMRON 16-30mm F2.8 A064 E". Strip the mount prefixes and product codes and
 * keep what a photographer would actually say.
 */
function shortLens(lens: string): string {
  return lens
    .replace(/^(FE|E|DT|SAL|SEL)\s+/i, "")
    .replace(/\s+A\d{3}\s*E?$/i, "")
    .replace(/^TAMRON\s+/i, "Tamron ")
    .replace(/^SIGMA\s+/i, "Sigma ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sorted unique values, most frequent first. */
function byFrequency(values: string[]): string[] {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([value]) => value);
}

function numericRange(values: number[], format: (n: number) => string): string | null {
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? format(min) : `${format(min)}–${format(max)}`;
}

/** Derive the colophon for an album from its photographs. */
function deriveFacts(photos: Photo[]): AlbumFacts {
  const dates = photos
    .map((photo) => photo.meta.takenOn)
    .filter((date): date is string => Boolean(date))
    .sort();

  const hours = photos
    .map((photo) => photo.meta.hour)
    .filter((hour): hour is number => typeof hour === "number");

  const times = photos
    .map((photo) => photo.meta.takenAt)
    .filter((time): time is string => Boolean(time));

  const first = dates[0];
  const last = dates[dates.length - 1];

  const span = formatSpan(first ?? null, last ?? null);

  const firstYear = first?.slice(0, 4);
  const lastYear = last?.slice(0, 4);
  const years =
    !firstYear || !lastYear
      ? ""
      : firstYear === lastYear
        ? firstYear
        : `${firstYear}–${lastYear.slice(2)}`;

  // Frames made between 19:00 and 05:59 — the honest definition of "after dark"
  // that doesn't need to know where the photograph was taken.
  const afterDark = hours.filter((hour) => hour >= 19 || hour <= 5).length;

  /**
   * Night-aware time bounds. Sorting clock times lexically would report a roll
   * shot from 21:00 to 04:00 as "00:12 — 23:58", which says nothing. Times are
   * rotated so the evening comes before the small hours.
   */
  let hourRange: string | null = null;
  if (times.length > 0) {
    const nightMajority = afterDark > hours.length / 2;
    const keyed = times.map((time) => {
      const hour = Number(time.slice(0, 2));
      const rotated = nightMajority && hour < 12 ? hour + 24 : hour;
      return { time, sort: rotated * 60 + Number(time.slice(3, 5)) };
    });
    keyed.sort((a, b) => a.sort - b.sort);
    const earliest = keyed[0].time;
    const latest = keyed[keyed.length - 1].time;
    hourRange = earliest === latest ? earliest : `${earliest} — ${latest}`;
  }

  return {
    count: photos.length,
    portraits: photos.filter((photo) => photo.orientation === "portrait").length,
    landscapes: photos.filter((photo) => photo.orientation === "landscape").length,
    span,
    firstDate: first ?? null,
    lastDate: last ?? null,
    years,
    cameras: byFrequency(
      photos.map((photo) => photo.meta.camera).filter((c): c is string => Boolean(c)),
    ),
    lenses: byFrequency(
      photos
        .map((photo) => photo.meta.lens)
        .filter((lens): lens is string => Boolean(lens))
        .map(shortLens),
    ),
    focalRange: numericRange(
      photos
        .map((photo) => photo.meta.focalLength)
        .filter((f): f is number => typeof f === "number"),
      (n) => `${n}mm`,
    ),
    apertureRange: numericRange(
      photos
        .map((photo) => photo.meta.aperture)
        .filter((a): a is number => typeof a === "number"),
      (n) => `f/${n}`,
    ),
    isoRange: numericRange(
      photos
        .map((photo) => photo.meta.iso)
        .filter((i): i is number => typeof i === "number"),
      (n) => `${n}`,
    ),
    afterDark,
    hourRange,
  };
}

/** Read one album, its photographs, and the facts derived from them. */
export function getAlbum(slug: AlbumSlug): AlbumWithPhotos | null {
  const album = albums.find((entry) => entry.slug === slug);
  if (!album) return null;

  const filenames = readAlbumDirectory(slug);

  const photos: Photo[] = [];
  let previousTilt: number | null = null;

  filenames.forEach((filename, index) => {
    const photo = toPhoto(album, filename, index, filenames.length, previousTilt);
    if (photo) {
      photos.push(photo);
      previousTilt = photo.tilt;
    }
  });

  // `cover.jpg` wins if present; otherwise the first photo stands in. This
  // keeps cover selection a file-naming decision rather than a code change.
  const cover =
    photos.find((photo) => photo.src.endsWith(`/${COVER_FILENAME}`)) ??
    photos[0] ??
    null;

  return { ...album, photos, cover, facts: deriveFacts(photos) };
}

/** Read every album, in registry order. */
export function getAlbums(): AlbumWithPhotos[] {
  return albums
    .map((album) => getAlbum(album.slug))
    .filter((album): album is AlbumWithPhotos => album !== null);
}

/** The album after `slug`, wrapping around, for end-of-album navigation. */
export function getNextAlbum(slug: AlbumSlug): Album {
  const index = albums.findIndex((album) => album.slug === slug);
  return albums[(index + 1) % albums.length];
}

/** The album before `slug`, wrapping around. */
export function getPreviousAlbum(slug: AlbumSlug): Album {
  const index = albums.findIndex((album) => album.slug === slug);
  return albums[(index - 1 + albums.length) % albums.length];
}

/**
 * A handful of covers from an album, evenly spaced through it. Used by the index
 * to show more than one photograph per album without picking favourites.
 */
export function sampleAlbum(photos: Photo[], count: number): Photo[] {
  if (photos.length <= count) return photos;

  const step = photos.length / count;
  return Array.from({ length: count }, (_, i) => photos[Math.floor(i * step)]);
}
