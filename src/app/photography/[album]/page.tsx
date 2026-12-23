import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import {
  ALBUM_SLUGS,
  canvasVars,
  isAlbumSlug,
  type AlbumSlug,
} from "@/data/photography";
import {
  getAlbum,
  getNextAlbum,
  getPreviousAlbum,
  type AlbumWithPhotos,
} from "@/lib/photography";
import { MetadataProvider } from "@/components/photography/MetadataProvider";
import { AlbumChrome } from "@/components/photography/AlbumChrome";
import AlbumFooter from "@/components/photography/AlbumFooter";
import Atmosphere from "@/components/photography/Atmosphere";
import ScrollProgress from "@/components/photography/ScrollProgress";
import WallText from "@/components/photography/WallText";
import {
  ShelfOverture,
  SpreadOverture,
  TilesOverture,
  VoidOverture,
} from "@/components/photography/Overture";
import VoidLayout from "@/components/photography/layouts/VoidLayout";
import ShelfLayout from "@/components/photography/layouts/ShelfLayout";
import TilesLayout from "@/components/photography/layouts/TilesLayout";
import FilmstripLayout from "@/components/photography/layouts/FilmstripLayout";
import SpreadLayout from "@/components/photography/layouts/SpreadLayout";

/**
 * /photography/[album]
 *
 * Every album is statically rendered from a build-time folder scan, then handed to
 * whichever layout its registry entry names.
 *
 * The page itself is deliberately thin. Its whole job is to assemble one album's
 * world in the right order — palette on the root, atmosphere over it, title card,
 * wall text, photographs, ending — and to let the album's own tokens decide what
 * each of those looks like. Anything that differs between albums lives in the
 * registry or in the layout, never here.
 */
export const dynamic = "force-static";

export function generateStaticParams() {
  return ALBUM_SLUGS.map((album) => ({ album }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ album: string }>;
}): Promise<Metadata> {
  const { album: slug } = await params;

  if (!isAlbumSlug(slug)) return {};

  const album = getAlbum(slug);
  if (!album) return {};

  return {
    title: album.title,
    description: `${album.title} — ${album.voice.subtitle}. ${album.facts.count} photographs, ${album.facts.span}.`,
    robots: { index: false, follow: false },
  };
}

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ album: string }>;
}) {
  const { album: slug } = await params;

  if (!isAlbumSlug(slug)) notFound();

  const album = getAlbum(slug as AlbumSlug);
  if (!album) notFound();

  const nextAlbum = getNextAlbum(album.slug);
  const previousAlbum = getPreviousAlbum(album.slug);
  // Only the cover is wanted, but reading it means scanning the next album's
  // folder — which is free here, because this all happens at build time.
  const nextCover = getAlbum(nextAlbum.slug)?.cover ?? null;

  const { photos, facts } = album;

  return (
    <MetadataProvider>
      {/*
        Travel between albums.

        Clicking through to the next album used to be a cut: the page was replaced
        and you were simply somewhere else. Now the departing album carries on
        upward and out while the arriving one climbs a full viewport from below, so
        moving from Nocturne to Relic feels like continuing to scroll rather than
        being teleported.

        Direction comes from the link that was used — see `transitionTypes` in
        AlbumFooter — so going back to the previous album reverses it. `default:
        "none"` keeps every other navigation, including opening an album from the
        index, exactly as it was; only the two sideways doors animate.

        This is done with view transitions rather than by animating the album's own
        markup because the browser animates *snapshots*. Putting a transform on
        anything wrapping this page would turn it into a containing block for
        `position: fixed`, which would drag the grain, the vignette, the top bar and
        the lightbox out of the viewport and into the album. Snapshots leave the
        live DOM untouched.
      */}
      <ViewTransition
        enter={{
          "album-next": "album-next-enter",
          "album-prev": "album-prev-enter",
          default: "none",
        }}
        exit={{
          "album-next": "album-next-exit",
          "album-prev": "album-prev-exit",
          default: "none",
        }}
      >
        <div
          className="ph-root relative min-h-screen"
          // Every colour and texture the section's stylesheet reads comes from here.
          style={canvasVars(album)}
        >
          {/*
            Grain, falloff, paper and lamplight. Fixed to the viewport, so they sit
            over the whole album rather than over any one photograph.
          */}
          <Atmosphere
            album={album}
            lamp={album.layout === "shelf"}
            torch={album.layout === "void"}
          />

          <ScrollProgress />
          <AlbumChrome album={album} photoCount={photos.length} />

          {photos.length === 0 ? (
            <p
              className="ph-label px-6 pb-32 pt-40"
              style={{ color: album.canvas.inkMuted }}
            >
              No photographs yet — drop .jpg files into public/photography/
              {album.slug}/
            </p>
          ) : (
            <>
              <AlbumOverture album={album} />
              <WallText album={album} />
              <AlbumBody album={album} />
            </>
          )}

          <AlbumFooter
            album={album}
            facts={facts}
            nextAlbum={nextAlbum}
            nextCover={nextCover}
            previousAlbum={previousAlbum}
          />
        </div>
      </ViewTransition>
    </MetadataProvider>
  );
}

/**
 * The title card, where the album has one.
 *
 * Us is the exception: its roll claims the viewport outright, so its title is
 * printed on the exposed leader at the head of the strip instead. Putting a
 * separate title card above it would mean scrolling past a page of nothing before
 * the film starts, which is the one thing that album must not do.
 */
function AlbumOverture({ album }: { album: AlbumWithPhotos }) {
  switch (album.layout) {
    case "void":
      return (
        <VoidOverture album={album} facts={album.facts} cover={album.cover} />
      );
    case "shelf":
      return <ShelfOverture album={album} facts={album.facts} />;
    case "tiles":
      return <TilesOverture album={album} facts={album.facts} />;
    case "spread":
      return <SpreadOverture album={album} facts={album.facts} />;
    case "filmstrip":
      return null;
  }
}

/** Pick the layout named by the album registry. */
function AlbumBody({ album }: { album: AlbumWithPhotos }) {
  const { photos } = album;

  switch (album.layout) {
    case "void":
      return <VoidLayout album={album} photos={photos} />;
    case "shelf":
      return <ShelfLayout album={album} photos={photos} />;
    case "tiles":
      return <TilesLayout album={album} photos={photos} />;
    case "filmstrip":
      return (
        <FilmstripLayout album={album} photos={photos} facts={album.facts} />
      );
    case "spread":
      return <SpreadLayout album={album} photos={photos} />;
  }
}
