/**
 * Is the narrow-viewport overflow real, or an artifact of mobile emulation?
 *
 * Runs each album at narrow widths with and without isMobile. A real layout bug
 * shows up in both; an emulation artifact only in the mobile case. Also prints
 * what 100vw resolves to versus the content width, which is the quantity that
 * matters for any frame sized in vw.
 *
 *   node scripts/check-vw.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
const ALBUMS = ["nocturne", "relic", "grit", "us", "idyll"];

const browser = await chromium.launch();

for (const album of ALBUMS) {
  for (const mobile of [false, true]) {
    for (const width of [402, 760]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      await page.goto(`${BASE}/photography/${album}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1100);
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.6));
      await page.waitForTimeout(700);

      const m = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.cssText =
          "position:absolute;width:100vw;height:1px;left:0;top:0;visibility:hidden";
        document.body.appendChild(probe);
        const vw100 = Math.round(probe.getBoundingClientRect().width);
        probe.remove();

        const root = document.querySelector(".ph-root");
        return {
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          vw100,
          rootWidth: root ? Math.round(root.getBoundingClientRect().width) : null,
        };
      });

      const over = m.scrollWidth - m.clientWidth;
      const vwGap = m.vw100 - m.clientWidth;
      console.log(
        `${album.padEnd(9)} w=${width} mobile=${String(mobile).padEnd(5)} ` +
          `client=${m.clientWidth} scroll=${m.scrollWidth} ` +
          `overflow=${over > 0 ? "+" + over : "0"} ` +
          `100vw=${m.vw100} (vw-client=${vwGap})`,
      );

      await context.close();
    }
  }
}

await browser.close();
