/**
 * Album registry for the photography section.
 *
 * Adding photographs to an existing album needs no change here — the folder is
 * scanned. This file only describes the albums themselves: what they're called,
 * how they are coloured and textured, how they say their own name, and which
 * layout renders them.
 *
 * To add an album: create `public/photography/<slug>/`, add an entry below, and
 * point `layout` at one of the existing layouts (or a new one).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * A NOTE ON THE WRITING
 *
 * `subtitle`, `note` and `section.intro` are the only invented text on the whole
 * site. Everything else a visitor reads — dates, cameras, lenses, exposures,
 * counts, times of night — is read out of the files at build time and is
 * therefore true.
 *
 * `note` is the wall text. It is printed at the *entrance* to each album rather
 * than after the last frame, because the sentence that tells you how to look is
 * worth nothing once you have finished looking. Each one is written in a
 * different register on purpose — clipped for Nocturne, formal for Relic, blunt
 * for Grit, warm for Us, slow for Idyll — so the five albums sound like five
 * different places and not like one voice describing five folders.
 *
 * Rewrite them all in your own words; they are the difference between a gallery
 * and a portfolio.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { CSSProperties } from "react";

export const ALBUM_SLUGS = ["nocturne", "relic", "grit", "us", "idyll"] as const;

export type AlbumSlug = (typeof ALBUM_SLUGS)[number];

/** Which layout component renders an album's photographs. */
export type AlbumLayout = "void" | "shelf" | "tiles" | "filmstrip" | "spread";

/**
 * Per-album colour. Each album is its own world, but they all describe
 * themselves with the same handful of tokens so the set reads as art direction
 * rather than five unrelated pages. These are emitted as CSS custom properties
 * on the album root, so the stylesheet can reach them without prop drilling.
 */
export type AlbumCanvas = {
  /** Page background. */
  background: string;
  /** Primary text colour. */
  ink: string;
  /** Dimmed text colour, used for counts and metadata. */
  inkMuted: string;
  /** Rules, marks, active states — one colour per album, used sparingly. */
  accent: string;
  /**
   * What a photograph physically sits on in this album: a mat board, a tile
   * bed, film rebate, paper. Never the page background, or the print would have
   * no edge.
   */
  surface: string;
};

/**
 * How the grain tile is composited onto the canvas.
 *
 * This has to be a per-album decision, because a single blend mode cannot put
 * grain on both a black page and a cream one. `overlay` — the obvious choice —
 * multiplies in the shadows, so on #000000 it produces *exactly nothing*, and it
 * screens in the highlights, so on #F1EDE3 it clips away to nothing as well. It
 * only bites in the midtones.
 *
 * So each album asks for the blend that suits its own value range:
 *
 *  - `screen` for the dark rooms. Grain adds light, which is also how grain
 *    actually behaves: it is visible as speckle *in* the shadows, not over them.
 *  - `overlay` for a mid-tone canvas, where it has midtones to work with.
 *  - `multiply` for paper, where grain is ink sitting on stock and must darken.
 */
export type GrainBlend = "screen" | "overlay" | "multiply";

/**
 * Physical texture of the page. Kept low: texture should be felt at the edge of
 * vision, not looked at.
 */
export type AlbumTexture = {
  /**
   * Grain opacity, 0–1.
   *
   * Only comparable between albums that share a `grainBlend`: `screen` at 0.14 and
   * `overlay` at 0.30 are roughly the same amount of visible texture. The pair is
   * the knob, not the number on its own.
   */
  grain: number;
  /** How the grain is composited. See GrainBlend. */
  grainBlend: GrainBlend;
  /** Corner darkening, 0–1. */
  vignette: number;
  /** Paper fibre wash — only for the albums that are pretending to be printed. */
  paper: boolean;
};

/** How an album speaks: its display face, its one line, its unit of counting. */
export type AlbumVoice = {
  /**
   * Display face for the album's own name. Each maps to a font declared in the
   * photography layout, so the portfolio side never loads any of them.
   */
  display: "serif" | "didone" | "poster" | "garamond";
  /** A single line under the title. Yours to rewrite. */
  subtitle: string;
  /** Two or three sentences at the head of the album. Yours to rewrite. */
  note: string;
  /**
   * What one photograph is called here, as it is printed beside that one
   * photograph: "Cat. 07", "No. 12", "Plate 03". Abbreviations are correct in that
   * position and only in that position.
   */
  unit: string;
  /**
   * What a *number* of them are called: "39 objects", "37 frames".
   *
   * Needed because `unit` cannot be pluralised by adding an "s". Doing that
   * produced "39 cats" in the index and, worse, "RELIC · 39 CAT." and "GRIT · 37
   * NO." in the top bar of every page of those two albums — an abbreviation is a
   * label, not a noun. Lower case; every place it is used is uppercased by
   * `.ph-label`.
   */
  unitPlural: string;
  /** One word for the index, to separate five titles into five subjects. */
  kicker: string;
};

/**
 * How photographs arrive on screen. One signature per album, because motion is
 * as legible as colour: a print settling out of darkness and a page leafing over
 * are different rooms.
 */
export type AlbumMotion = "settle" | "lift" | "cut" | "pan" | "leaf";

/**
 * Overrides for the fixed top bar.
 *
 * The bar is scrimmed in the page colour so it stays legible over a photograph
 * that runs to the top of the page. Grit is the one album that opens on something
 * else — a black band — and a bar scrimmed in its light grey canvas would read as
 * a grey stripe laid across it.
 */
export type AlbumChromeTokens = {
  scrim: string;
  ink: string;
  muted: string;
};

export type Album = {
  slug: AlbumSlug;
  title: string;
  layout: AlbumLayout;
  canvas: AlbumCanvas;
  texture: AlbumTexture;
  voice: AlbumVoice;
  motion: AlbumMotion;
  chrome?: AlbumChromeTokens;
};

export const albums: readonly Album[] = [
  {
    slug: "nocturne",
    title: "Nocturne",
    layout: "void",
    // True black. These frames are mostly black already, so any lift in the
    // background would put a visible box around every photograph.
    canvas: {
      background: "#000000",
      ink: "#E8E8E8",
      inkMuted: "#6E6E6E",
      // Cold mercury-vapour blue — the colour the dark reads as once your eyes
      // have adjusted.
      accent: "#8FA6C4",
      surface: "#0A0A0A",
    },
    texture: { grain: 0.15, grainBlend: "screen", vignette: 0.7, paper: false },
    voice: {
      display: "serif",
      subtitle: "Between last light and first",
      note: "None of this was arranged. I walk, and the light is whatever somebody forgot to turn off. Wide open, hand-held, one frame — the street was not going to hold still and there was no second guess at the exposure. What the dark gave up is what is here.",
      unit: "Frame",
      unitPlural: "frames",
      kicker: "Night",
    },
    motion: "settle",
  },
  {
    slug: "relic",
    title: "Relic",
    layout: "shelf",
    // Warmer than Nocturne's true black — the inside of a cabinet rather than a
    // night street, which suits brass, wood, and worn metal.
    canvas: {
      background: "#16130F",
      ink: "#E9E2D3",
      inkMuted: "#8B8172",
      accent: "#C79A55",
      // Mat board. Every object in this album stands on the same cream card.
      surface: "#DDD4C1",
    },
    texture: { grain: 0.11, grainBlend: "screen", vignette: 0.55, paper: false },
    voice: {
      display: "didone",
      subtitle: "Objects that outlived their use",
      note: "Every one of these was made to do a job and then kept well past the point of doing it. They are photographed the way a collection is photographed — one at a time, close, lit from above, each on the same cream card — so that the only thing left to compare is how differently each of them has been worn down.",
      unit: "Cat.",
      unitPlural: "objects",
      kicker: "Objects",
    },
    motion: "lift",
  },
  {
    slug: "grit",
    title: "Grit",
    layout: "tiles",
    canvas: {
      background: "#B7B5B0",
      ink: "#0D0D0D",
      inkMuted: "#494845",
      // Hazard red, used once per screen at most.
      accent: "#D5301C",
      surface: "#0A0A0A",
    },
    texture: { grain: 0.3, grainBlend: "overlay", vignette: 0.12, paper: false },
    voice: {
      display: "poster",
      subtitle: "Pasted up, not hung",
      note: "Street frames are worth more in a crowd. So: no gutters, no white walls, and not one of them given the room to be the best one. Grey, because this many colours arguing at once is a different album. Point at something and the colour comes back.",
      unit: "No.",
      unitPlural: "frames",
      kicker: "Street",
    },
    motion: "cut",
    // Opens on a black band rather than on its own grey canvas.
    chrome: { scrim: "#0A0A0A", ink: "#F4F4F2", muted: "#8B8A86" },
  },
  {
    slug: "us",
    title: "Us",
    layout: "filmstrip",
    canvas: {
      background: "#121317",
      ink: "#DCDCDC",
      inkMuted: "#7F8288",
      // Edge printing amber, the colour of exposed leader.
      accent: "#E0A75C",
      // Film rebate — darker than the page, so the strip reads as an object
      // lying on a light table.
      surface: "#0A0A0B",
    },
    texture: { grain: 0.1, grainBlend: "screen", vignette: 0.42, paper: false },
    voice: {
      display: "serif",
      subtitle: "One roll, in order",
      note: "People I know, in the order the roll saw them. I have never managed to break one of these up. The stretch in the middle where nothing much is happening is the part I would keep if I had to choose, so it stays in, and so does the order it came off the film.",
      unit: "Frame",
      unitPlural: "frames",
      kicker: "People",
    },
    motion: "pan",
  },
  {
    slug: "idyll",
    title: "Idyll",
    layout: "spread",
    canvas: {
      background: "#F1EDE3",
      ink: "#1B1A16",
      inkMuted: "#6D6557",
      accent: "#8A7A59",
      // Printed plate area: very slightly warmer than the page.
      surface: "#E7E1D3",
    },
    texture: { grain: 0.09, grainBlend: "multiply", vignette: 0.1, paper: true },
    voice: {
      display: "garamond",
      subtitle: "Quiet, and on purpose",
      note: "Nothing happens in any of these, and that is the entire reason they are here. They are set the way a book sets pictures — one or two to a spread, wide margins, a page you have to turn — because the only thing they ask of you is more time than a screen usually gives anything.",
      unit: "Plate",
      unitPlural: "plates",
      kicker: "Light",
    },
    motion: "leaf",
  },
] as const;

export function isAlbumSlug(value: string): value is AlbumSlug {
  return (ALBUM_SLUGS as readonly string[]).includes(value);
}

/**
 * Who made these.
 *
 * The one thing the section had no way of saying. Five rooms of art direction
 * still read as a template until a person's name is on them: a viewer needs to
 * know these are somebody's photographs and not a demo of a gallery layout. The
 * name is set in each album's own display face at the foot of the album, so the
 * signature changes voice with the room while staying the one constant.
 *
 * `intro` is authored, like `subtitle` and `note` — rewrite it. It stands in for
 * the line the index used to carry ("Five albums, five different rooms"), which
 * was the design describing itself rather than anyone talking to a visitor.
 */
export const section = {
  author: "Aidan Gonzales",
  intro:
    "These are the ones I keep going back to. They are sorted by the kind of looking rather than by the year, so start with whichever name appeals.",
} as const;

/**
 * WCAG relative luminance of a `#rrggbb` colour, 0 for black and 1 for white.
 *
 * Exists because several of the index's decisions depend on how *light* an album
 * is rather than on which album it is. Two of the five have light canvases — Grit's
 * grey and Idyll's cream — and a rule tuned on the three dark ones behaves quite
 * differently there. Hard-coding "Grit and Idyll are the bright ones" would go
 * stale the moment a sixth album is added, so it is measured instead.
 */
export function relativeLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;

  const channel = (offset: number) => {
    const srgb = parseInt(full.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };

  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/**
 * How light an album's page is, 0–1. Nocturne is 0.00, Grit about 0.46, Idyll
 * about 0.85.
 */
export function canvasLightness(album: Album): number {
  return relativeLuminance(album.canvas.background);
}

/**
 * Mix two `#rrggbb` colours. `amount` is how much of `b` to use.
 *
 * Used by the index to take a *tint* of an album rather than its whole canvas.
 * Two of the five albums are near-white pages, and a full-viewport swap to one of
 * those from a near-black index is a 400-fold jump in luminance — a flashbang, and
 * no transition curve makes it not one. Mixing lets the index keep an album's hue
 * without taking its brightness.
 *
 * Naive sRGB interpolation, which is wrong in the way that matters least here: the
 * inputs are a near-black and one album colour, and the result is only ever used as
 * a dim background wash.
 */
export function mixHex(a: string, b: string, amount: number): string {
  const parse = (hex: string) => {
    const v = hex.replace("#", "");
    const full =
      v.length === 3
        ? v
            .split("")
            .map((c) => c + c)
            .join("")
        : v;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };

  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const t = Math.min(1, Math.max(0, amount));

  const channel = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, "0");

  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`;
}

/**
 * Album tokens as CSS custom properties.
 *
 * Set once on an album's root element so the photography stylesheet can style
 * grain, rules, mats and captions without every component being handed the
 * whole album object.
 */
export function canvasVars(album: Album): CSSProperties {
  return {
    "--ph-bg": album.canvas.background,
    "--ph-ink": album.canvas.ink,
    "--ph-ink-muted": album.canvas.inkMuted,
    "--ph-accent": album.canvas.accent,
    "--ph-surface": album.canvas.surface,
    "--ph-grain": String(album.texture.grain),
    "--ph-grain-blend": album.texture.grainBlend,
    "--ph-vignette": String(album.texture.vignette),
  } as CSSProperties;
}

/** Tailwind font-family utility for an album's display face. */
export const DISPLAY_FONT_CLASS: Record<AlbumVoice["display"], string> = {
  serif: "ph-face-serif",
  didone: "ph-face-didone",
  poster: "ph-face-poster",
  garamond: "ph-face-garamond",
};
