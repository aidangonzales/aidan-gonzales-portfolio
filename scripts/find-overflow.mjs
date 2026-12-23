/**
 * Find what is actually causing horizontal overflow.
 *
 * Walks every element and reports the ones whose box extends past the layout
 * viewport, widest first, with enough identifying detail to find them in source.
 * Run per album and per viewport.
 *
 *   node scripts/find-overflow.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
const ALBUMS = ["nocturne", "relic", "grit", "us", "idyll"];

const VIEWPORTS = [
  ["desktop", { width: 1512, height: 945 }, false],
  ["phone", { width: 402, height: 874 }, true],
];

async function inspect(page) {
  return page.evaluate(() => {
    // clientWidth of <html> is the layout viewport, excluding any scrollbar.
    const limit = document.documentElement.clientWidth;
    const offenders = [];

    document.querySelectorAll("*").forEach((node) => {
      const style = getComputedStyle(node);
      if (style.position === "fixed") return; // does not create document overflow
      if (style.display === "none" || style.visibility === "hidden") return;

      const rect = node.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const right = rect.right;
      if (right <= limit + 0.5) return;

      offenders.push({
        over: Math.round((right - limit) * 10) / 10,
        tag: node.tagName.toLowerCase(),
        cls: (node.getAttribute("class") ?? "").slice(0, 110),
        w: Math.round(rect.width),
        left: Math.round(rect.left),
        position: style.position,
        text: (node.textContent ?? "").trim().slice(0, 40),
      });
    });

    offenders.sort((a, b) => b.over - a.over);

    return {
      limit,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      // Only the deepest few matter; ancestors inherit the overflow.
      offenders: offenders.slice(0, 12),
      count: offenders.length,
    };
  });
}

const browser = await chromium.launch();

for (const album of ALBUMS) {
  for (const [label, viewport, mobile] of VIEWPORTS) {
    const context = await browser.newContext({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(`${BASE}/photography/${album}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);

    // Overflow can appear only once content further down has laid out.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2));
    await page.waitForTimeout(800);

    const result = await inspect(page);

    const bad = result.scrollWidth > result.limit + 0.5;
    console.log(
      `\n=== ${album} / ${label} ===  limit=${result.limit} innerWidth=${result.innerWidth} scrollWidth=${result.scrollWidth} ${bad ? "OVERFLOW" : "ok"}`,
    );
    if (result.count > 0) {
      console.log(`  ${result.count} element(s) past the edge:`);
      result.offenders.forEach((o) =>
        console.log(
          `   +${o.over}px  <${o.tag} class="${o.cls}"> w=${o.w} left=${o.left} pos=${o.position} ${o.text ? `text="${o.text}"` : ""}`,
        ),
      );
    }
    await context.close();
  }
}

await browser.close();
