/**
 * Find the exact node responsible for horizontal overflow, by experiment.
 *
 * Hides one subtree at a time and re-measures document scrollWidth. Whichever
 * removal makes the overflow disappear is the culprit; then it recurses into that
 * subtree until it reaches a leaf. This is slower than reading rectangles but it
 * cannot be fooled by clipping, transforms, or emulation quirks.
 *
 *   node scripts/bisect-overflow.mjs [baseUrl]
 */

import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";

const CASES = [
  ["nocturne", 402],
  ["us", 402],
  ["us", 760],
];

const browser = await chromium.launch();

for (const [album, width] of CASES) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/photography/${album}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.6));
  await page.waitForTimeout(600);

  const trail = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    const overflowNow = () => document.documentElement.scrollWidth - limit;

    const baseline = overflowNow();
    if (baseline <= 0) return { baseline, steps: [] };

    const describe = (n) =>
      `<${n.tagName.toLowerCase()}${n.getAttribute("class") ? ` class="${n.getAttribute("class").slice(0, 80)}"` : ""}>`;

    const steps = [];
    let node = document.body;

    // Walk down: at each level, find the child whose removal removes the overflow.
    for (let depth = 0; depth < 40; depth++) {
      const children = [...node.children];
      let culprit = null;

      for (const child of children) {
        const prev = child.style.display;
        child.style.display = "none";
        const after = overflowNow();
        child.style.display = prev;
        if (after <= 0) {
          culprit = child;
          break;
        }
      }

      if (!culprit) {
        // No single child accounts for it: this node itself is the widest thing,
        // or several siblings share the blame.
        steps.push({
          stop: true,
          at: describe(node),
          note: "no single child removal clears the overflow - this node is the edge",
          scrollWidth: node.scrollWidth,
          clientWidth: node.clientWidth,
          offsetWidth: node.offsetWidth,
        });
        break;
      }

      const cs = getComputedStyle(culprit);
      const r = culprit.getBoundingClientRect();
      steps.push({
        node: describe(culprit),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        inlineWidth: culprit.style?.width || "",
        cssWidth: cs.width,
        minWidth: cs.minWidth,
        marginLeft: cs.marginLeft,
        display: cs.display,
        position: cs.position,
        overflowX: cs.overflowX,
        text: (culprit.textContent ?? "").trim().slice(0, 46),
      });

      if (culprit.children.length === 0) break;
      node = culprit;
    }

    return { baseline, limit, steps };
  });

  console.log(`\n############ ${album} @ ${width}px  overflow=+${trail.baseline}px ############`);
  trail.steps.forEach((s, i) => {
    if (s.stop) {
      console.log(`${"  ".repeat(i)}STOP at ${s.at}`);
      console.log(`${"  ".repeat(i)}  ${s.note}`);
      console.log(
        `${"  ".repeat(i)}  scrollWidth=${s.scrollWidth} clientWidth=${s.clientWidth} offsetWidth=${s.offsetWidth}`,
      );
    } else {
      console.log(
        `${"  ".repeat(i)}${s.node} L=${s.left} R=${s.right} w=${s.width} inline="${s.inlineWidth}" css=${s.cssWidth} minW=${s.minWidth} ml=${s.marginLeft} disp=${s.display} pos=${s.position} ovfX=${s.overflowX}${s.text ? ` text="${s.text}"` : ""}`,
      );
    }
  });

  await context.close();
}

await browser.close();
