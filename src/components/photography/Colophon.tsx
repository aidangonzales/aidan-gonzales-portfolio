import type { Album } from "@/data/photography";
import { DISPLAY_FONT_CLASS } from "@/data/photography";
import type { AlbumFacts } from "@/lib/photography";

/**
 * The colophon.
 *
 * Every value here is read out of the JPEGs at build time — dates, bodies,
 * lenses, focal lengths, apertures, sensitivities, and the clock times the
 * shutter actually fired. None of it is authored, so none of it can drift out of
 * date when photographs are added or removed.
 *
 * This is the part that makes the section feel like it belongs to a photographer
 * rather than to a template: it is specific, it is checkable, and no two albums
 * produce the same list.
 */

type Row = { label: string; value: string };

function buildRows(album: Album, facts: AlbumFacts): Row[] {
  const rows: Row[] = [];

  const shape = [
    facts.portraits > 0 ? `${facts.portraits} upright` : null,
    facts.landscapes > 0 ? `${facts.landscapes} across` : null,
  ]
    .filter(Boolean)
    .join(", ");

  rows.push({
    // The registry now carries the collective noun, so this no longer has to
    // special-case Relic to avoid printing "Cat.s".
    label: album.voice.unitPlural,
    value: shape ? `${facts.count} — ${shape}` : String(facts.count),
  });

  rows.push({ label: "Made", value: facts.span });

  if (facts.hourRange) {
    rows.push({
      label: "Between",
      value:
        facts.afterDark > 0
          ? `${facts.hourRange}  ·  ${facts.afterDark} after dark`
          : facts.hourRange,
    });
  }

  if (facts.cameras.length > 0) {
    rows.push({ label: "Body", value: facts.cameras.join(", ") });
  }

  if (facts.lenses.length > 0) {
    rows.push({ label: "Glass", value: facts.lenses.join("  ·  ") });
  }

  const exposure = [facts.focalRange, facts.apertureRange, facts.isoRange ? `ISO ${facts.isoRange}` : null]
    .filter(Boolean)
    .join("  ·  ");

  if (exposure) rows.push({ label: "Range", value: exposure });

  return rows;
}

export default function Colophon({
  album,
  facts,
  className = "",
}: {
  album: Album;
  facts: AlbumFacts;
  className?: string;
}) {
  const rows = buildRows(album, facts);
  const printed = album.texture.paper;

  return (
    <section
      className={`mx-auto w-full max-w-5xl px-6 sm:px-10 ${className}`}
      aria-label={`${album.title} — how these photographs were made`}
    >
      <div className={printed ? "ph-double-rule" : "ph-rule"} />

      <dl className="mt-8 grid grid-cols-1 gap-x-12 gap-y-6 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-2">
            <dt
              className="ph-label"
              style={{ color: album.canvas.accent, opacity: 0.85 }}
            >
              {row.label}
            </dt>
            <dd
              className={
                printed
                  ? `${DISPLAY_FONT_CLASS[album.voice.display]} text-xl leading-snug`
                  : "text-sm leading-relaxed"
              }
              style={{ color: album.canvas.ink, opacity: printed ? 0.9 : 0.72 }}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {/*
        Quiet provenance. This used to read "Read from the files, not typed in",
        which was the design congratulating itself in front of the visitor. The
        claim is still worth making — a photographer reading a colophon wants to
        know the numbers are real — so it stays, at the smallest size the section
        has and with the boast taken out.
      */}
      <p
        className="ph-label mt-10"
        style={{ color: album.canvas.inkMuted, opacity: 0.45 }}
      >
        Read from the files
      </p>
    </section>
  );
}
