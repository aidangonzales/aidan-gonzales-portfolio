import type { Album } from "@/data/photography";
import { AlbumNote } from "./Overture";
import Reveal from "./Reveal";

/**
 * Wall text.
 *
 * The authored paragraph, printed at the *entrance* to an album.
 *
 * It used to sit at the very end, after the colophon, on the argument that by
 * then you had seen what it referred to. That argument does not survive contact
 * with a visitor: the note is the only sentence in the album written by a person,
 * and putting it after seventy-five photographs meant almost nobody would ever
 * read it. A gallery hangs its wall text beside the door for the same reason — the
 * words that tell you how to look are worth nothing once you have finished
 * looking.
 *
 * Only three of the five albums are served here. Grit's note is printed inside its
 * black band and Us's on the exposed leader at the head of the roll, because in
 * those two albums the entrance is a piece of built scenery rather than a gap
 * between sections, and a separate text panel would interrupt it. See
 * TilesOverture and FilmstripLayout.
 *
 * A server component; only the reveal is a client island.
 */
export default function WallText({ album }: { album: Album }) {
  switch (album.layout) {
    /*
     * Nocturne. Set against the left margin, at the same indent as the hero title
     * directly above it, with a hairline standing beside it in the album's cold
     * blue. Deep space above and below: the paragraph has to feel like something
     * you came across on the walk, not a caption bolted to the title card.
     */
    case "void":
      return (
        <Reveal
          motion={album.motion}
          as="section"
          className="px-6 pb-[5vh] pt-[13vh] sm:px-12"
        >
          <div className="flex gap-6 sm:gap-8">
            <span className="ph-wall-mark shrink-0" aria-hidden="true" />
            <AlbumNote album={album} className="ph-wall-text" />
          </div>
        </Reveal>
      );

    /*
     * Relic. A catalogue puts a preface on the page after its title page, centred
     * under a label, above the plates. Everything here is centred except the
     * paragraph itself, which is left-aligned — centred body copy in a didone at
     * this measure is unreadable, and a real catalogue does not do it either.
     */
    case "shelf":
      return (
        <Reveal
          motion={album.motion}
          as="section"
          className="mx-auto flex max-w-3xl flex-col items-center px-6 pb-24 pt-6"
        >
          <p className="ph-label" style={{ color: album.canvas.accent }}>
            Preface
          </p>
          <AlbumNote album={album} className="ph-wall-text mt-7" />
        </Reveal>
      );

    /*
     * Idyll. Its own page, because that is what a book would give it: a label, a
     * double rule, and the note set with the opening initial it already carries.
     * Not a full viewport — the first spread should be showing at the bottom of
     * the screen, so the page reads as one you have turned to rather than another
     * title card.
     */
    case "spread":
      return (
        <Reveal
          motion={album.motion}
          as="section"
          className="flex min-h-[64svh] flex-col items-center justify-center px-8 pb-8"
        >
          <div className="w-full max-w-2xl">
            <p
              className="ph-label text-center"
              style={{ color: album.canvas.accent }}
            >
              Preface
            </p>

            <div className="ph-double-rule mt-6 w-full" />

            <AlbumNote album={album} className="ph-wall-text mx-auto mt-10" />
          </div>
        </Reveal>
      );

    // Printed inside the album's own scenery instead.
    case "tiles":
    case "filmstrip":
      return null;
  }
}
