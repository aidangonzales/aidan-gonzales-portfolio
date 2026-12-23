/**
 * Visual capture harness for the photography section.
 *
 * Screenshots the index and every album at desktop and phone widths, plus the
 * interaction states that cannot be reasoned about from source: the index at
 * rest, each title hovered, the handover frame *between* two titles, and a
 * scroll partway into each album.
 *
 * Also reports console errors and failed requests per page, which is the cheapest
 * way to catch a broken image path or a hydration mismatch.
 *
 * Usage (server must already be running):
 *   node scripts/shoot-photography.mjs [baseUrl]
 *
 * Output goes to .screenshots/ (gitignored).
 */

import { chromium } from "playwright";
import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), ".screenshots");

const ALBUMS = ["nocturne", "relic", "grit", "us", "idyll"];

const DESKTOP = { width: 1512, height: 945 };
const PHONE = { width: 402, height: 874 };

/** Everything the run noticed, printed as a report at the end. */
const findings = [];

function note(where, kind, detail) {
  findings.push({ where, kind, detail });
}

/**
 * Attach diagnostics to a page. Console errors and 4xx/5xx responses are the two
 * classes of problem a screenshot will not show you.
 */
function watch(page, where) {
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    // React's dev-only asset warnings are noise in a production build check.
    note(where, "console", text.slice(0, 300));
  });
  page.on("pageerror", (error) => note(where, "pageerror", String(error).slice(0, 300)));
  page.on("requestfailed", (request) =>
    note(where, "requestfailed", `${request.failure()?.errorText} ${request.url().slice(0, 160)}`),
  );
  page.on("response", (response) => {
    if (response.status() >= 400) {
      note(where, `http ${response.status()}`, response.url().slice(0, 160));
    }
  });
}

/** Let fonts, images and the entrance animations finish before shooting. */
async function settle(page, ms = 1600) {
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(ms);
}

async function shoot(page, name, options = {}) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), ...options });
}

/**
 * Measure how far the page moves vertically while hovering each title in turn.
 *
 * This is the bug that was reported twice and that a static screenshot cannot
 * show: if the footer changes height, the vertically centred title list slides.
 * Anything above about a pixel here is a layout shift.
 *
 * Measures a *stable* set of nodes. An earlier version keyed off
 * `ul li a span:nth-child(2)` and filtered out zero-width nodes, which silently
 * misaligned the arrays it was comparing: the underline rule under each title sits
 * at scaleX(0) when inactive and so measures zero width, but the active one does
 * not, so hovering changed how many spans matched and every index after it was
 * compared against the wrong baseline. It reported a phantom 2px drift on the last
 * album. The links themselves are always present and always have width.
 */
async function measureHoverStability(page) {
  const links = [];
  for (const link of await page.locator("ul >> li >> a").all()) {
    if (await link.isVisible()) links.push(link);
  }
  if (links.length === 0) return { drift: {} };

  const readPositions = () =>
    page.evaluate(() => {
      const round = (n) => Math.round(n * 100) / 100;
      const list = document.querySelector("ul");
      const h1 = document.querySelector("h1");
      return {
        tops: [...document.querySelectorAll("ul li a")]
          .filter((n) => n.getBoundingClientRect().width > 0)
          .map((n) => round(n.getBoundingClientRect().top)),
        h1Top: h1 ? round(h1.getBoundingClientRect().top) : 0,
        listTop: list ? round(list.getBoundingClientRect().top) : 0,
        listHeight: list ? round(list.getBoundingClientRect().height) : 0,
      };
    });

  const base = await readPositions();
  const drift = {};

  for (const [i, link] of links.entries()) {
    await link.hover();
    // Past the hover-intent delay and past the palette fade.
    await page.waitForTimeout(900);
    const now = await readPositions();

    let worst = Math.max(
      Math.abs(now.h1Top - base.h1Top),
      Math.abs(now.listTop - base.listTop),
      Math.abs(now.listHeight - base.listHeight),
    );

    // Only comparable if the node set is the same size; if it is not, that is
    // itself worth knowing rather than silently producing nonsense.
    if (now.tops.length !== base.tops.length) {
      drift[`hover_${i}`] = `node count changed ${base.tops.length}->${now.tops.length}`;
      continue;
    }
    now.tops.forEach((t, k) => {
      worst = Math.max(worst, Math.abs(t - base.tops[k]));
    });

    drift[`hover_${i}`] = Math.round(worst * 100) / 100;
  }

  return { base, drift };
}

/**
 * Read the computed transform of the cover stage and of each cover, at rest and
 * while hovering. Catches the class of bug where an animation and an inline style
 * fight over `transform`.
 */
async function readCoverTransforms(page) {
  return page.evaluate(() => {
    const stage = document.querySelector(".ph-ambient");
    const imgs = [...document.querySelectorAll(".ph-ambient img")];
    return {
      stageHasAnimation:
        stage ? getComputedStyle(stage).animationName !== "none" : null,
      stageTransform: stage ? getComputedStyle(stage).transform : null,
      covers: imgs.map((img) => ({
        opacity: getComputedStyle(img).opacity,
        transform: getComputedStyle(img).transform,
        animationName: getComputedStyle(img).animationName,
        transition: getComputedStyle(img).transitionProperty,
      })),
    };
  });
}

async function main() {
  // Clear previous output without removing the directory: the dev server may be
  // holding a log file open in here, and unlinking that fails on Windows.
  await mkdir(OUT, { recursive: true });
  for (const name of await readdir(OUT)) {
    if (name.endsWith(".png") || name === "report.txt") {
      await unlink(path.join(OUT, name)).catch(() => {});
    }
  }

  const browser = await chromium.launch();

  /* ───────────────────────────────── index, desktop ───────────────────────── */
  {
    const context = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 1 });
    const page = await context.newPage();
    watch(page, "index/desktop");

    await page.goto(`${BASE}/photography`, { waitUntil: "networkidle" });
    await settle(page, 2200);
    await shoot(page, "index-01-at-rest");

    // Hover each title: the palette, cover and footer should all commit.
    const links = await page.locator("ul >> li >> a").all();
    const visibleLinks = [];
    for (const link of links) {
      if (await link.isVisible()) visibleLinks.push(link);
    }
    note("index/desktop", "info", `${visibleLinks.length} desktop title links found`);

    for (const [i, link] of visibleLinks.entries()) {
      await link.hover();
      await page.waitForTimeout(900);
      const slug = (await link.getAttribute("href"))?.split("/").pop();
      await shoot(page, `index-02-hover-${i}-${slug}`);
    }

    // The handover frame: mid-move between two titles, which is where the
    // double-exposure and the neutral flash used to appear.
    if (visibleLinks.length >= 2) {
      await visibleLinks[0].hover();
      await page.waitForTimeout(700);
      const a = await visibleLinks[0].boundingBox();
      const b = await visibleLinks[1].boundingBox();
      if (a && b) {
        // Land exactly in the gap between the two rows.
        await page.mouse.move(a.x + 40, (a.y + a.height + b.y) / 2);
        await page.waitForTimeout(120);
        await shoot(page, "index-03-handover-in-gap");
        await visibleLinks[1].hover();
        await page.waitForTimeout(180);
        await shoot(page, "index-04-handover-arriving");
      }
    }

    // The reported bug: hover the first title, then leave upward past the masthead.
    await visibleLinks[0].hover();
    await page.waitForTimeout(800);
    const before = await readCoverTransforms(page);
    await page.mouse.move(DESKTOP.width / 2, 4);
    await page.waitForTimeout(90);
    const justAfter = await readCoverTransforms(page);
    await page.waitForTimeout(1400);
    const after = await readCoverTransforms(page);
    await shoot(page, "index-05-after-leaving-upward");

    note("index/desktop", "cover-transform", JSON.stringify({ before, justAfter, after }));

    const stability = await measureHoverStability(page);
    note("index/desktop", "hover-layout-drift", JSON.stringify(stability.drift));

    await context.close();
  }

  /* ───────────────────────────────── index, phone ─────────────────────────── */
  {
    const context = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    watch(page, "index/phone");
    await page.goto(`${BASE}/photography`, { waitUntil: "networkidle" });
    await settle(page, 1800);
    await shoot(page, "index-06-phone");

    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight + 1,
    );
    if (scrollable) {
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      note("index/phone", "PROBLEM", `index scrolls on phone: scrollHeight ${h} > viewport ${PHONE.height}`);
    }
    await context.close();
  }

  /* ───────────────────────────────── albums ───────────────────────────────── */
  for (const album of ALBUMS) {
    for (const [label, viewport, mobile] of [
      ["desktop", DESKTOP, false],
      ["phone", PHONE, true],
    ]) {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 1,
        isMobile: mobile,
        hasTouch: mobile,
      });
      const page = await context.newPage();
      watch(page, `${album}/${label}`);

      await page.goto(`${BASE}/photography/${album}`, { waitUntil: "networkidle" });
      await settle(page, 2200);
      await shoot(page, `${album}-${label}-01-overture`);

      // Horizontal overflow is the most common silent layout failure.
      const overflow = await page.evaluate(() => ({
        docWidth: document.documentElement.scrollWidth,
        winWidth: window.innerWidth,
        docHeight: document.documentElement.scrollHeight,
      }));
      if (overflow.docWidth > overflow.winWidth + 1) {
        note(
          `${album}/${label}`,
          "PROBLEM",
          `horizontal overflow: scrollWidth ${overflow.docWidth} > innerWidth ${overflow.winWidth}`,
        );
      }
      note(`${album}/${label}`, "metrics", JSON.stringify(overflow));

      // Wall text, which should be reachable just past the title card.
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.05));
      await page.waitForTimeout(1300);
      await shoot(page, `${album}-${label}-02-walltext`);

      // Into the body of the album.
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2.4));
      await page.waitForTimeout(1500);
      await shoot(page, `${album}-${label}-03-body`);

      // The end: colophon, signature, door.
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await page.waitForTimeout(1800);
      await shoot(page, `${album}-${label}-04-end`);

      await context.close();
    }
  }

  await browser.close();

  const report = findings
    .map((f) => `[${f.where}] ${f.kind}: ${f.detail}`)
    .join("\n");
  await writeFile(path.join(OUT, "report.txt"), report, "utf8");

  console.log("\n================ REPORT ================");
  const problems = findings.filter(
    (f) => f.kind === "PROBLEM" || f.kind === "pageerror" || f.kind.startsWith("http") || f.kind === "requestfailed" || f.kind === "console",
  );
  if (problems.length === 0) {
    console.log("no console errors, failed requests or overflow detected");
  } else {
    problems.forEach((f) => console.log(`[${f.where}] ${f.kind}: ${f.detail}`));
  }
  console.log("\n---- measurements ----");
  findings
    .filter((f) => ["metrics", "hover-layout-drift", "cover-transform", "info"].includes(f.kind))
    .forEach((f) => console.log(`[${f.where}] ${f.kind}: ${f.detail}`));
  console.log(`\nscreenshots in ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
