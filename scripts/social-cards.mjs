// Draws the link-preview pictures (1200×630) that postbuild.mjs names in each page's og:image: one per section,
// into public/social/. Run again when a section's name or line changes, and commit the pictures.
//
//   node scripts/social-cards.mjs
//
// Needs Chrome, and the gridline repo beside this one with `npm install` run in it (it has playwright-core).
import {createRequire} from "node:module";
import {fileURLToPath, pathToFileURL} from "node:url";
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const gridline = fileURLToPath(new URL("../../gridline/package.json", import.meta.url));
const {chromium} = createRequire(gridline)("playwright-core");
const vendor = (p) => pathToFileURL(fileURLToPath(new URL(`../vendor/gridline/${p}`, import.meta.url))).href;

// Gridline core colours only: none of the sections' own colours carry a meaning here
const CARDS = {
  home: {over: "jharg.com", title: "Electricity prices, cyclocross and road racing",
    line: "How a UK unit rate is built up, and every race with its start times, results and videos.", accent: "var(--ink)"},
  energy: {over: "jharg.com · Energy", title: "How a UK electricity bill is built",
    line: "Network charges and levies, region by region and half hour by half hour.", accent: "var(--category-1)"},
  cx: {over: "jharg.com · Cyclocross", title: "The cyclocross season",
    line: "Every race with UK start times, where to watch, full results and videos. Updated daily.", accent: "var(--category-2)"},
  road: {over: "jharg.com · Road", title: "Every WorldTour race since 2020",
    line: "Men's and women's, stage by stage: results, standings and who wore which jersey.", accent: "var(--category-3)"},
  riders: {over: "jharg.com · Riders", title: "Every result, rider by rider",
    line: "Road since 2020 and cyclocross since 2018–19, on one page each.", accent: "var(--category-4)"},
};

const html = ({over, title, line, accent}) => `<!doctype html><html data-theme="day"><head>
<link rel="stylesheet" href="${vendor("assets/fonts/fonts.css")}">
<link rel="stylesheet" href="${vendor("tokens/build/tokens.css")}">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; }
  body { background: var(--surface); color: var(--ink); font-family: "Instrument Sans", sans-serif;
         display: flex; flex-direction: column; justify-content: space-between; padding: 72px 80px; box-sizing: border-box;
         border-top: 16px solid ${accent}; }
  .over { font-family: "Martian Mono", monospace; font-size: 26px; letter-spacing: 0.04em; color: var(--ink-muted); }
  h1 { font-size: 84px; line-height: 1.02; font-weight: 650; letter-spacing: -0.02em; margin: 0; max-width: 1000px; }
  p { font-size: 34px; line-height: 1.3; color: var(--ink-muted); margin: 0; max-width: 980px; }
</style></head><body><div class="over">${over}</div><h1>${title}</h1><p>${line}</p></body></html>`;

mkdirSync(new URL("../public/social/", import.meta.url), {recursive: true});
const browser = await chromium.launch({channel: "chrome"});
const page = await browser.newPage({viewport: {width: 1200, height: 630}});
// a page from a file, so it can load the fonts and tokens (a blank page can't read files)
const dir = mkdtempSync(join(tmpdir(), "social-")), file = join(dir, "card.html");
for (const [name, card] of Object.entries(CARDS)) {
  writeFileSync(file, html(card));
  await page.goto(pathToFileURL(file).href, {waitUntil: "load"});
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path: fileURLToPath(new URL(`../public/social/${name}.png`, import.meta.url))});
  console.log(`public/social/${name}.png`);
}
await browser.close();
rmSync(dir, {recursive: true});
