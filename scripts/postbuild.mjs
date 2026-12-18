// After `vite build`, write one HTML file per
// app route, so GitHub Pages serves a real page at every URL (deep links, refreshes, link
// previews), plus redirects from the pre-/energy/ article URLs.
//
// Each page gets its title and description, a canonical link (its address without a query string: `?region=`
// and the like are the same page) and link-preview tags (Open Graph, with the section's picture from
// public/social/, made by scripts/social-cards.mjs). Every page goes in sitemap.xml, named in robots.txt.
import {copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync} from "node:fs";
import {dirname, join} from "node:path";

const DIST = "dist";
const shell = readFileSync(join(DIST, "index.html"), "utf8");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const SITE = "https://jharg.com";
const DEFAULT_DESCRIPTION = shell.match(/<meta name="description" content="([^"]*)"/)[1];
const sitemap = [];

// The address a file is served at: cx/index.html is /cx/, cx/results/x.html is /cx/results/x
const pathOf = (file) => "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
// Each section's link-preview picture (public/social/)
const picture = (path) => `${SITE}/social/${["energy", "cx", "road", "riders"].find((s) => path.startsWith(`/${s}/`)) ?? "home"}.png`;

/** canonical: the address this page is a copy of (/cx/2026-27/ is /cx/); null for a page not to be indexed. */
function page(file, title, description, {canonical} = {}) {
  const path = pathOf(file), index = canonical !== null && file !== "404.html";
  const url = SITE + (canonical ?? path), desc = description ?? DEFAULT_DESCRIPTION;
  let html = shell.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`);
  const head = index ? [
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="jharg">`,
    `<meta property="og:title" content="${esc(title.replace(/ \| jharg$/, ""))}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${picture(path)}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ] : [`<meta name="robots" content="noindex">`];
  html = html.replace("</head>", `  ${head.join("\n  ")}\n</head>`);
  if (index && canonical === undefined) sitemap.push(url);
  const out = join(DIST, file);
  mkdirSync(dirname(out), {recursive: true});
  writeFileSync(out, html);
}

function redirect(file, to) {
  const out = join(DIST, file);
  if (existsSync(out)) throw new Error(`redirect would overwrite ${out}`);
  mkdirSync(dirname(out), {recursive: true});
  writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>Moved</title>
<link rel="canonical" href="${to}"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>
<p>This page has moved to <a href="${to}">${to}</a>.</p>\n`);
}

// App routes
page("index.html", "jharg: UK electricity prices, cyclocross and road racing",
  "How the unit rate on a UK electricity bill is built up; every cyclocross race this season with UK start times, where to watch, results and videos; and every WorldTour road race since 2020.");
const seasons = JSON.parse(readFileSync("public/cx/data/seasons.json", "utf8"));
const label = (s) => s.replace("-", "–");
const CX_NOW = "Every World Cup, Superprestige, X²O Trofee, HG Cross, championship and National Trophy race, with UK start times, where to watch, results and videos.";
page("cx/index.html", `Cyclocross ${label(seasons.current)} | jharg`, CX_NOW);
// /cx/<season>/ for every season, the current one included (it shows the same page as /cx/)
for (const {season} of seasons.seasons) {
  if (season === seasons.current) page(`cx/${season}/index.html`, `Cyclocross ${label(season)} | jharg`, CX_NOW, {canonical: "/cx/"});
  else page(`cx/${season}/index.html`, `Cyclocross ${label(season)} | jharg`,
    `The ${label(season)} cyclocross season: every race, its winners, full results and videos.`);
}
page("cx/stats/index.html", "Cyclocross in numbers | jharg",
  "Who wins, which nations fill the top 10, how close the racing is and head-to-heads, across every season since 2018–19.");
page("energy/index.html", "Energy | jharg", "Data-driven pieces on how UK electricity prices are built.");
page("energy/duos/index.html", "DUoS: Distribution Use of System | jharg",
  "How the network charge on a GB electricity bill varies by region and time of day, with a cost calculator for all 14 regions.");
page("energy/tnuos/index.html", "TNUoS: Transmission Network Use of System | jharg",
  "How the transmission charge on a GB electricity bill has changed through the TCR and RIIO-ET3, by region, with NESO's forecasts and a cost calculator.");
page("energy/aahedc/index.html", "AAHEDC: High-cost distribution levy | jharg",
  "The flat national levy on GB electricity bills that spreads the cost of the north of Scotland's distribution network, year by year.");
page("energy/electricity-pricing/index.html", "How electricity is priced | jharg",
  "The cost stack behind a GB domestic unit rate: wholesale, network charges, policy levies, supplier costs, and how losses scale each one.");
page("privacy/index.html", "Privacy and credits | jharg",
  "What jharg.com collects (no cookies, no accounts), how it uses YouTube, and whose data it shows.");
page("404.html", "Not found | jharg");

const resultsDir = "public/cx/data/results";
let n = 0;
for (const f of readdirSync(resultsDir).filter((f) => f.endsWith(".json"))) {
  const r = JSON.parse(readFileSync(join(resultsDir, f), "utf8"));
  // /cx/results/<id> is served from <id>.html (no trailing-slash redirect)
  page(`cx/results/${r.event_id}.html`, `${r.name} results | jharg`,
    `Full results for every category at ${r.name}, ${r.place}.`);
  n++;
}

// Riders: the list, and a page for each who has raced cyclocross (with their road results, so their /road/ page moves here).
// One whose birth year isn't known isn't offered to search engines: they could be under 18 (riders/SPEC.md).
const everyone = JSON.parse(readFileSync("public/riders/data/everyone.json", "utf8"));
const links = JSON.parse(readFileSync("public/riders/data/links.json", "utf8"));
const moved = {...Object.fromEntries(links.road_same.map((id) => [id, id])), ...links.road}; // road id -> page id
page("riders/index.html", "Riders | jharg", "Every rider in the road results since 2020 and the cyclocross results since 2018–19: find one, and see every result.");
let riderPages = 1;
for (const row of everyone.riders) {
  const r = Object.fromEntries(everyone.fields.map((f, i) => [f, row[i]]));
  if (r.page !== "riders") continue;
  page(`riders/${r.id}/index.html`, `${r.name} | jharg`,
    `${r.name}'s ${r.road_races && r.cx_races ? "cyclocross and road" : r.cx_races ? "cyclocross" : "road"} results, season by season.`, r.born ? {} : {canonical: null});
  riderPages++;
}

// Road: /road/, a page per season, and per edition its page, a stage race's tab pages and one per stage
// (/road/races/<race>/<year>/stage-<n> is served from stage-<n>.html, like the cx results pages)
let roadPages = 0;
if (existsSync("public/road/data/seasons.json")) {
  const road = JSON.parse(readFileSync("public/road/data/seasons.json", "utf8"));
  const first = road.seasons[road.seasons.length - 1]?.year;
  // /road/ opens on the newest season with results (as currentSeason in app/src/domains/road/data.ts)
  const current = (road.seasons.find((s) => s.raced > 0) ?? road.seasons[0])?.year;
  page("road/index.html", `Road ${current ?? ""} | jharg`,
    `Every WorldTour season since ${first}: every stage, every standings table after every stage, and who wore which jersey.`);
  page("road/races/index.html", "Every road race | jharg",
    `Every men's and women's WorldTour race and championship since ${first}, with each year's winner.`);
  const races = new Map(); // race -> its latest name (seasons are newest first)
  for (const {year} of road.seasons) {
    page(`road/${year}/index.html`, `Road ${year} | jharg`, `The ${year} road season, men's and women's WorldTour.`,
      year === current ? {canonical: "/road/"} : {});
    for (const e of JSON.parse(readFileSync(`public/road/data/seasons/${year}.json`, "utf8")).editions) {
      if (!races.has(e.race)) races.set(e.race, e.name);
      page(`road/races/${e.race}/${year}/index.html`, `${e.name} ${year} | jharg`,
        e.upcoming ? `The ${year} ${e.name}: dates, the route once it's announced, and past winners.`
          : e.stages > 1 ? `Every stage of the ${year} ${e.name}: results, the standings after each stage and who wore which jersey.`
          : `Full results of the ${year} ${e.name}.`);
      roadPages++;
      // a stage race's tabs: Stages (Route before it starts) and, once a stage is raced, Story
      if (e.class.startsWith("2.")) {
        page(`road/races/${e.race}/${year}/stages/index.html`, `${e.name} ${year}: ${e.upcoming ? "route" : "stages"} | jharg`,
          e.upcoming ? `The route of the ${year} ${e.name}, stage by stage.` : `Every stage of the ${year} ${e.name}: who won, who led after it, and the highlights.`);
        roadPages++;
        if (!e.upcoming) {
          page(`road/races/${e.race}/${year}/story/index.html`, `${e.name} ${year}: story | jharg`,
            `How the ${year} ${e.name} unfolded: the gaps and who held each jersey, stage by stage.`);
          roadPages++;
        }
      }
      // a race not yet run has no stage pages
      if (e.stages > 1 && !e.upcoming) for (let n = 1; n <= e.stages; n++) {
        page(`road/races/${e.race}/${year}/stage-${n}.html`, `${e.name} ${year}, stage ${n} | jharg`,
          `Stage ${n} of the ${year} ${e.name}: the result and the standings after it.`);
        roadPages++;
      }
    }
  }
  for (const [race, name] of races) {
    page(`road/races/${race}/index.html`, `${name} | jharg`, `Every edition of the ${name} since ${first}, with its winners.`);
    roadPages++;
  }
  // a page per rider, from every season's riders file
  const riders = new Map();
  for (const {year} of road.seasons) {
    const f = `public/road/data/riders/${year}.json`;
    if (existsSync(f)) for (const r of JSON.parse(readFileSync(f, "utf8")).riders) if (!riders.has(r.id)) riders.set(r.id, r.name);
  }
  for (const [id, name] of riders) {
    if (moved[id]) { redirect(`road/riders/${id}/index.html`, `/riders/${moved[id]}/`); continue; }
    page(`road/riders/${id}/index.html`, `${name} | jharg`, `${name}'s road races: results, stage wins and days in the lead.`);
    roadPages++;
  }
}

// The fonts' licence has to travel with them
const FONTS = "vendor/gridline/assets/fonts";
mkdirSync(join(DIST, "licences"), {recursive: true});
for (const f of readdirSync(FONTS).filter((f) => f.startsWith("OFL"))) copyFileSync(join(FONTS, f), join(DIST, "licences", f));

// Article URLs from before the energy section existed
for (const p of ["duos", "tnuos", "aahedc", "electricity-pricing"]) redirect(`${p}/index.html`, `/energy/${p}/`);

// Every page, for search engines
writeFileSync(join(DIST, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`postbuild: ${n} results pages, ${seasons.seasons.length} season pages, ${roadPages} road pages, ${riderPages} rider pages (and ${Object.keys(moved).length} moved from /road/), 10 app pages, 4 redirects; ${sitemap.length} in the sitemap`);
