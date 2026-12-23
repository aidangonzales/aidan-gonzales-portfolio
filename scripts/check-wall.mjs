/**
 * Count the holes in Grit's wall.
 *
 * Reads each tile's resolved grid placement, marks the cells it occupies, and
 * reports any cell inside the wall's bounding rows that nothing covers. A wall
 * whose whole idea is that the frames butt together should report zero.
 *
 *   node scripts/check-wall.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();

for (const [label, width, columns] of [
  ["phone", 402, 6],
  ["tablet", 900, 6],
  ["desktop", 1512, 12],
]) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${BASE}/photography/grit`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  const result = await page.evaluate((cols) => {
    const wall = document.querySelector(".ph-wall");
    if (!wall) return null;

    const tiles = [...wall.children];
    const wallRect = wall.getBoundingClientRect();

    // Derive the cell size from the grid itself.
    const cell = wallRect.width / cols;

    const occupied = new Set();
    let maxRow = 0;

    tiles.forEach((tile) => {
      const r = tile.getBoundingClientRect();
      const c0 = Math.round((r.left - wallRect.left) / cell);
      const r0 = Math.round((r.top - wallRect.top) / cell);
      const cw = Math.round(r.width / cell);
      const ch = Math.round(r.height / cell);
      for (let y = r0; y < r0 + ch; y++) {
        for (let x = c0; x < c0 + cw; x++) occupied.add(`${x},${y}`);
        maxRow = Math.max(maxRow, r0 + ch);
      }
    });

    // Only count holes above the final band; a ragged last row is the wall's edge.
    const holes = [];
    for (let y = 0; y < maxRow; y++) {
      for (let x = 0; x < cols; x++) {
        if (!occupied.has(`${x},${y}`)) holes.push({ x, y });
      }
    }

    // A hole in the very last band is the bottom edge of the wall, not a gap.
    const lastBandStart = maxRow - 3;
    const interior = holes.filter((h) => h.y < lastBandStart);

    return {
      tiles: tiles.length,
      cols,
      cellPx: Math.round(cell),
      rows: maxRow,
      totalHoles: holes.length,
      interiorHoles: interior.length,
      sample: interior.slice(0, 10),
    };
  }, columns);

  console.log(`\n=== grit / ${label} (${width}px, ${columns} cols) ===`);
  console.log(JSON.stringify(result, null, 2));

  await context.close();
}

await browser.close();
