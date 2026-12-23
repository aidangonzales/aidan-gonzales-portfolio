/**
 * Compact review frames.
 *
 * The full-size PNGs from shoot-photography.mjs are 1.5-1.8MB each, which is fine
 * on disk but unreliable to hand to a reviewer in bulk. This captures the same
 * states at a smaller viewport and encodes JPEG, landing around 100-200KB, which is
 * enough to judge colour, contrast and composition.
 *
 *   node scripts/shoot-compact.mjs [baseUrl] [targets]
 *
 * targets: comma separated, any of
 *   index-rest, index-hover-<slug>, <slug>-overture, <slug>-body, <slug>-end
 * Defaults to the index at rest plus a hover on every album.
 */

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), ".screenshots", "compact");

const ALBUMS = ["nocturne", "relic", "grit", "us", "idyll"];

const requested = (process.argv[3] ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const targets =
  requested.length > 0
    ? requested
    : ["index-rest", ...ALBUMS.map((a) => `index-hover-${a}`)];

// Small enough to encode cheaply, large enough that type is still judgeable.
const VIEWPORT = { width: 1000, height: 625 };
const JPEG = { type: "jpeg", quality: 62 };

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
const page = await context.newPage();

async function openIndex() {
  await page.goto(`${BASE}/photography`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(2200);
}

async function visibleTitleLinks() {
  const links = [];
  for (const link of await page.locator("ul >> li >> a").all()) {
    if (await link.isVisible()) links.push(link);
  }
  return links;
}

for (const target of targets) {
  if (target === "index-rest") {
    await openIndex();
    await page.mouse.move(5, 300);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, "index-rest.jpg"), ...JPEG });
    console.log("index-rest.jpg");
    continue;
  }

  const hover = target.match(/^index-hover-(.+)$/);
  if (hover) {
    const slug = hover[1];
    await openIndex();
    const links = await visibleTitleLinks();
    const idx = ALBUMS.indexOf(slug);
    if (idx < 0 || !links[idx]) {
      console.log(`skip ${target}: no such title`);
      continue;
    }
    // Well past HOVER_INTENT_MS and past the palette fade, so this is the
    // committed steady state rather than a frame mid-transition.
    await links[idx].hover();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(OUT, `index-hover-${slug}.jpg`), ...JPEG });
    console.log(`index-hover-${slug}.jpg`);
    continue;
  }

  const album = target.match(/^(.+)-(overture|body|end)$/);
  if (album) {
    const [, slug, where] = album;
    await page.goto(`${BASE}/photography/${slug}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(2000);
    if (where === "body") {
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2.4));
      await page.waitForTimeout(1500);
    } else if (where === "end") {
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await page.waitForTimeout(1800);
    }
    await page.screenshot({ path: path.join(OUT, `${slug}-${where}.jpg`), ...JPEG });
    console.log(`${slug}-${where}.jpg`);
    continue;
  }

  console.log(`skip ${target}: unrecognised`);
}

await browser.close();
