import type { Album } from "@/data/photography";
import Torch from "./Torch";

/**
 * The air in the room.
 *
 * Grain, corner falloff, paper fibre and lamplight, all fixed to the viewport so
 * they belong to the page rather than to any photograph, and all driven by the
 * album's own texture tokens. Strength is deliberately low everywhere: texture
 * that you notice is texture that is competing with the work.
 *
 * A server component — every layer is CSS. The one exception is Nocturne's
 * pointer light, which needs a cursor and is isolated in its own client island
 * so nothing else here ships JavaScript.
 */
export default function Atmosphere({
  album,
  /** Relic's cabinet lamp. Off elsewhere. */
  lamp = false,
  /** Nocturne's pointer light. Off elsewhere, and off on touch devices. */
  torch = false,
}: {
  album: Album;
  lamp?: boolean;
  torch?: boolean;
}) {
  return (
    <>
      {album.texture.paper && <div className="ph-paper" aria-hidden="true" />}
      {lamp && <div className="ph-spotlight" aria-hidden="true" />}
      {torch && <Torch />}
      {album.texture.vignette > 0 && (
        <div className="ph-vignette" aria-hidden="true" />
      )}
      {album.texture.grain > 0 && <div className="ph-grain" aria-hidden="true" />}
    </>
  );
}
