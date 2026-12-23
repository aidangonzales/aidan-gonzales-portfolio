import type { Metadata } from "next";
import {
  Anton,
  Bodoni_Moda,
  Cormorant_Garamond,
  Instrument_Serif,
} from "next/font/google";

import "./photography.css";

/**
 * Bare layout for the photography section.
 *
 * No Header or Footer: those live in the `(main)` route group, so this section
 * renders on an empty page and each album controls its own canvas.
 *
 * Every display face is declared here rather than in the root layout, and the
 * section stylesheet is imported here rather than into globals.css, so the
 * portfolio side of the site downloads none of it.
 *
 * Four faces, one per voice in the album registry. This is the single largest
 * reason the five albums read as five different places: a page can change its
 * colours and still feel like the same page, but a page that speaks in a
 * different typeface is somewhere else.
 */

/** Nocturne, Us — quiet high-contrast serif. */
const displaySerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-serif",
});

/** Relic — a didone, which is the face museum plates and catalogues are set in. */
const didone = Bodoni_Moda({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ph-didone",
});

/** Grit — condensed poster caps, for something pasted up rather than hung. */
const poster = Anton({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ph-poster",
});

/** Idyll — a book face, set light and large. */
const garamond = Cormorant_Garamond({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-ph-garamond",
});

/** Idyll's subtitles and captions, which want a true italic rather than a slant. */
const garamondItalic = Cormorant_Garamond({
  subsets: ["latin"],
  style: "italic",
  display: "swap",
  variable: "--font-ph-garamond-italic",
});

export const metadata: Metadata = {
  title: "Photographs",
  // Unlisted: kept out of search results and not linked from the portfolio.
  // Note this is obscurity, not access control — anyone with the URL can view it.
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function PhotographyLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div
      className={`${displaySerif.variable} ${didone.variable} ${poster.variable} ${garamond.variable} ${garamondItalic.variable} flex-1 font-sans`}
    >
      {/*
        Scroll reveals start from a hidden state written into the server HTML so
        nothing flashes before the observer arms. Without JavaScript that state
        would never be cleared, so it is cancelled outright here.
      */}
      <noscript>
        <style>{`.ph-reveal{opacity:1!important;transform:none!important;filter:none!important}
.ph-enter,.ph-enter-blur,.ph-enter-fade,.ph-draw{animation:none!important;opacity:1!important;transform:none!important;filter:none!important}`}</style>
      </noscript>

      {children}
    </div>
  );
}
