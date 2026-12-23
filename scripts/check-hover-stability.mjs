/**
 * Does hovering the index move the page, at any width?
 *
 * The earlier check only ran at 1512px, where the footer's two fact lines each fit
 * on one line. Below about 1100px they wrap, and because the album line's length
 * differs per album, the stacked cell can be two lines for one album and one for
 * another - which would bring back the very layout shift the stacking was meant to
 * remove, just at narrower windows.
 *
 * Records the exact top of every title and of the masthead, hovers each album in
 * turn, and reports the largest movement seen.
 *
 *   node scripts/check-hover-stability.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
const WIDTHS = [1512, 1280, 1100, 1000, 900, 820, 768];

const browser = await chromium.launch();
let worstOverall = 0;

for (const width of WIDTHS) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/photography`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(2200);

  const links = [];
  for (const link of await page.locator("ul >> li >> a").all()) {
    if (await link.isVisible()) links.push(link);
  }

  if (links.length === 0) {
    console.log(`${String(width).padStart(5)}px  desktop list not shown (phone layout)`);
    await context.close();
    continue;
  }

  const positions = () =>
    page.evaluate(() => {
      const out = [];
      document.querySelectorAll("h1, ul li a").forEach((n) => {
        out.push(Math.round(n.getBoundingClientRect().top * 100) / 100);
      });
      // Height of the footer row, which is what was pushing the list around.
      const footer = document.querySelector(".md\\:flex.items-end");
      out.push(footer ? Math.round(footer.getBoundingClientRect().height) : -1);
      return out;
    });

  await page.mouse.move(5, 400);
  await page.waitForTimeout(1400);
  const base = await positions();

  let worst = 0;
  let worstAt = "";

  for (const [i, link] of links.entries()) {
    await link.hover();
    // Past the intent delay and past the palette fade.
    await page.waitForTimeout(1500);
    const now = await positions();
    for (let k = 0; k < base.length; k++) {
      const d = Math.abs((now[k] ?? 0) - (base[k] ?? 0));
      if (d > worst) {
        worst = d;
        worstAt = `album ${i}, node ${k}`;
      }
    }
  }

  worstOverall = Math.max(worstOverall, worst);
  const verdict = worst <= 1 ? "stable" : `SHIFT ${worst}px (${worstAt})`;
  console.log(`${String(width).padStart(5)}px  ${verdict}`);

  await context.close();
}

await browser.close();

console.log(`\nworst movement at any width: ${worstOverall}px`);
process.exit(worstOverall > 1 ? 1 : 0);
