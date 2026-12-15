// Opens each kind of page at phone width and lists what's hard to use there (docs/mobile.md). Changes nothing.
//
//   npm run build && npm run preview     (leave it running)
//   node scripts/check-phone.mjs         (or: node scripts/check-phone.mjs http://localhost:3000 road cx)
//
// Needs Chrome, and the gridline repo beside this one with `npm install` run in it (it has playwright-core).
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";

const gridline = fileURLToPath(new URL("../../gridline/package.json", import.meta.url));
const {chromium} = createRequire(gridline)("playwright-core");

const tour = "/road/races/tour-de-france/";
const PAGES = {
  home: "/", cx: "/cx/", cxpast: "/cx/2024-25/", cxresult: "/cx/results/2026-12-06-sp-ruddervoorde", cxstats: "/cx/stats/",
  road: "/road/", races: "/road/races/", race: tour, overall: `${tour}2026/`, stages: `${tour}2026/stages/`, stage: `${tour}2026/stage-9`,
  story: `${tour}2026/story/`, oneday: "/road/races/paris-roubaix/2026/", roadrider: "/road/riders/tadej-pogacar-slo-1998/",
  riders: "/riders/", rider: "/riders/lucinda-brand-ned-1989/",
  energy: "/energy/", duos: "/energy/duos/", tnuos: "/energy/tnuos/", aahedc: "/energy/aahedc/", pricing: "/energy/electricity-pricing/",
};
const args = process.argv.slice(2);
const base = args[0]?.startsWith("http") ? args.shift() : "http://localhost:4173";
const names = args.length ? args : Object.keys(PAGES);

// Runs in the page
function look() {
  const seen = [...document.querySelectorAll("main *, header *")].filter((e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    return r.width > 1 && r.height > 1 && c.visibility !== "hidden" && +c.opacity > 0;
  });
  const name = (e) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") || "").trim().split(/\s+/)[0]}`.replace(/\.$/, "");
  const tally = (list) => {
    const n = {};
    for (const k of list) n[k] = (n[k] || 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, c]) => `${k} ×${c}`).join(", ");
  };
  // a chart drawn to a viewBox shrinks its text with it
  const textSize = (e) => {
    const s = parseFloat(getComputedStyle(e).fontSize), svg = e.closest("svg");
    return svg?.viewBox.baseVal?.width ? s * svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : s;
  };
  const inText = (e) => getComputedStyle(e).display === "inline" && e.parentElement.textContent.trim().length > e.textContent.trim().length + 12;
  // a link whose ::after covers its whole row, card or button is as big as that
  const stretched = (e) => getComputedStyle(e, "::after").position === "absolute";
  const taps = seen.filter((e) => e.matches("a[href], button, select, input, summary") && !inText(e) && !stretched(e));
  const side = (e) => { const r = (e.closest("label") ?? e).getBoundingClientRect(); return Math.min(r.width, r.height); };
  return {
    screens: (document.documentElement.scrollHeight / innerHeight).toFixed(1),
    "scrolls sideways": tally(seen.filter((e) => e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX))
      .map((e) => `${name(e)} ${e.scrollWidth} in ${e.clientWidth}`)),
    "taps under 24px": tally(taps.filter((e) => side(e) < 23.5).map(name)),
    "fields under 16px (iPhone zooms in)": tally(seen.filter((e) => e.matches("select, textarea, input:not([type=checkbox], [type=radio], [type=range])")
      && parseFloat(getComputedStyle(e).fontSize) < 16).map(name)),
    "text under 11px": tally(seen.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && textSize(e) < 10.9)
      .map((e) => `${name(e)} ${textSize(e).toFixed(0)}px`)),
    "says hover or click": tally(seen.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && /\b(hover|click)\b/i.test(n.textContent)))
      .map((e) => e.textContent.trim().slice(0, 60))),
  };
}

/** How much the page jumps about as it loads on a slow phone */
async function shift(path) {
  const ctx = await browser.newContext({viewport: {width: 375, height: 667}, isMobile: true, hasTouch: true});
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000});
  await cdp.send("Emulation.setCPUThrottlingRate", {rate: 4});
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.shift += e.value; })
      .observe({type: "layout-shift", buffered: true});
  });
  await page.goto(base + path, {waitUntil: "networkidle", timeout: 90_000});
  await page.waitForTimeout(1000);
  const s = await page.evaluate(() => window.shift);
  await ctx.close();
  return s.toFixed(3);
}

const browser = await chromium.launch({channel: "chrome"});
for (const n of names) {
  const out = {};
  for (const width of [375, 320]) {
    const ctx = await browser.newContext({viewport: {width, height: 667}, isMobile: true, hasTouch: true});
    const page = await ctx.newPage();
    await page.goto(base + PAGES[n]);
    await page.waitForTimeout(1500);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    if (wide > width) out[`wider than ${width}px`] = `${wide}px`;
    if (width === 375) Object.assign(out, await page.evaluate(look));
    await ctx.close();
  }
  out["layout shift on slow 4G (good: 0.1 or less)"] = await shift(PAGES[n]);
  console.log(`\n${n}  ${PAGES[n]}`);
  for (const [k, v] of Object.entries(out)) if (v) console.log(`  ${k}: ${v}`);
}
await browser.close();
