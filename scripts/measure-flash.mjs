/**
 * Measure the index's brightness swing without disturbing what is being measured.
 *
 * An earlier version screenshotted after each row, which added enough latency that
 * every row dwelled long past the hover-intent threshold - so it recorded the
 * deliberate case while claiming to test the fast one.
 *
 * This installs a requestAnimationFrame sampler inside the page that records the
 * album root's computed background colour on every frame, then performs a real
 * uninterrupted pointer sweep, then reads the samples back. Sampling costs nothing
 * per frame and adds no waits, so the pointer timing is honest.
 *
 * Background colour is the right thing to track: it is the whole viewport, so it
 * dominates perceived brightness. Grit's canvas is 46% luminance and Idyll's 85%,
 * against 0.3% at rest.
 *
 *   node scripts/measure-flash.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1512, height: 945 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();

await page.addInitScript(() => {
  window.__samples = [];
  const srgb = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const tick = () => {
    const root = document.querySelector(".ph-root");
    if (root) {
      const bg = getComputedStyle(root).backgroundColor;
      const m = bg.match(/\d+(\.\d+)?/g);
      if (m) {
        const lum =
          0.2126 * srgb(+m[0]) + 0.7152 * srgb(+m[1]) + 0.0722 * srgb(+m[2]);
        window.__samples.push({ t: Math.round(performance.now()), lum });
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

await page.goto(`${BASE}/photography`, { waitUntil: "networkidle" });
await page.waitForTimeout(2200);

const links = [];
for (const link of await page.locator("ul >> li >> a").all()) {
  if (await link.isVisible()) links.push(link);
}
const boxes = [];
for (const link of links) boxes.push(await link.boundingBox());

const first = boxes[0];
const last = boxes[boxes.length - 1];

const report = async (label) => {
  const s = await page.evaluate(() => {
    const out = window.__samples.slice();
    window.__samples.length = 0;
    return out;
  });
  if (s.length === 0) return console.log(`${label}: no samples`);
  const lums = s.map((x) => x.lum);
  const peak = Math.max(...lums);
  const min = Math.min(...lums);
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  console.log(
    `${label.padEnd(34)} frames=${String(s.length).padStart(3)}  min=${pct(min).padStart(6)}  peak=${pct(peak).padStart(6)}  swing=${pct(peak - min).padStart(6)}`,
  );
  return peak;
};

/**
 * Mean screen value of what is actually on screen, from real pixels.
 *
 * Note this averages *gamma-encoded* sRGB, not linear luminance. That is
 * deliberate: perceived lightness tracks the encoded value far more closely than
 * the linear one, so this is the number that corresponds to "how bright does it
 * look". It is not a photometric measurement and should not be called luminance —
 * a mid grey reads about 21% here and about 4% in linear terms.
 *
 * The rAF sampler above only watches the page background, which is the right thing
 * to track during a sweep because it is the whole viewport and costs nothing to
 * read. But it cannot see the cover photograph. This is slow — it takes a
 * screenshot — so it is only used on states that have already settled, where the
 * added latency changes nothing.
 */
async function screenValue() {
  const shot = await page.screenshot({ type: "png" });
  return page.evaluate(async (base64) => {
    const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const w = 96;
    const h = Math.max(1, Math.round((bitmap.height / bitmap.width) * w));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    }
    return sum / (data.length / 4);
  }, shot.toString("base64"));
}

/* settle at rest, then clear */
await page.mouse.move(20, 500);
await page.waitForTimeout(2500);
await report("at rest");

/* ── the reported problem: one fast drag down the whole list ─────────────── */
await page.mouse.move(first.x + 60, first.y + first.height / 2, { steps: 2 });
await page.mouse.move(last.x + 60, last.y + last.height / 2, { steps: 18 });
await page.mouse.move(1480, 30, { steps: 4 });
await page.waitForTimeout(400);
await report("FAST SWEEP down + off list");

await page.mouse.move(20, 500);
await page.waitForTimeout(2600);

/* ── a slower drag, still not a deliberate hover ─────────────────────────── */
for (const box of boxes) {
  await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 3 });
  await page.waitForTimeout(70);
}
await page.mouse.move(1480, 30);
await page.waitForTimeout(400);
await report("MEDIUM SWEEP (70ms per row)");

await page.mouse.move(20, 500);
await page.waitForTimeout(2600);

/* ── deliberate: the settled state of every album, from real pixels ─────── */

const pct = (n) => `${(n * 100).toFixed(1)}%`;

await page.mouse.move(5, 400);
await page.waitForTimeout(2600);
const restLum = await screenValue();
console.log(`\nsettled mean screen value, real pixels (perceptual, gamma-encoded)`);
console.log(`  at rest${" ".repeat(20)}${pct(restLum).padStart(6)}`);

const names = ["nocturne", "relic", "grit", "us", "idyll"];
let worst = restLum;

for (const [i, box] of boxes.entries()) {
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.waitForTimeout(2000);
  const lum = await screenValue();
  worst = Math.max(worst, lum);
  const jump = lum / Math.max(restLum, 0.0001);
  console.log(
    `  hover ${(names[i] ?? String(i)).padEnd(20)}${pct(lum).padStart(6)}   ${jump.toFixed(1)}x resting`,
  );
  await page.mouse.move(5, 400);
  await page.waitForTimeout(2200);
  await page.evaluate(() => (window.__samples.length = 0));
}

console.log(
  `\nbrightest settled state: ${pct(worst)} against ${pct(restLum)} at rest.`,
);
console.log(
  `The index used to adopt album backgrounds outright, which put Idyll's page`,
);
console.log(`alone at 94% on this scale.`);
console.log(`\nA fast sweep should not move the page at all.`);
console.log(`A deliberate hover should stay dim while still reading as that album.`);

await browser.close();
