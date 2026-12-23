/**
 * One sizing rule for every album.
 *
 * All of these photographs are 3:2, so "the same size" has an exact meaning: the
 * same print, turned on its side. Both orientations are given the same long edge,
 * which makes their areas equal — a portrait is L tall by 2L/3 wide, a landscape
 * L wide by 2L/3 tall.
 *
 * Every layout sizes its frames through this helper so no album can drift into
 * mixing print sizes, which reads as carelessness rather than composition.
 *
 * Only the width is ever set; height follows from the image's own aspect ratio,
 * so nothing is cropped or distorted.
 */

type Dimensions = { width: number; height: number };

/**
 * Width of a frame whose long edge is `longEdge`.
 *
 * `longEdge` is any CSS length — usually a `min()` of a viewport height and width
 * so the frame fits both tall and narrow screens.
 */
export function frameWidth(photo: Dimensions, longEdge: string): string {
  const aspect = photo.width / photo.height;

  // Landscape: the width *is* the long edge. Portrait: the width is the short
  // edge, so scale by the true aspect ratio rather than assuming exactly 2/3.
  return aspect >= 1
    ? longEdge
    : `calc(${longEdge} * ${aspect.toFixed(4)})`;
}

/**
 * Relative width of a frame when a layout works in percentages rather than CSS
 * lengths, as the shelves do. `landscapePercent` is the long edge; portraits get
 * the matching short edge.
 */
export function framePercent(
  photo: Dimensions,
  landscapePercent: number,
): number {
  const aspect = photo.width / photo.height;
  return aspect >= 1 ? landscapePercent : landscapePercent * aspect;
}
