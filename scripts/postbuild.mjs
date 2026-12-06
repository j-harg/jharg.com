// After `vite build`, write one HTML file per
// app route, so GitHub Pages serves a real page at every URL (deep links, refreshes, link
// previews), plus redirects from the pre-/energy/ article URLs.
import {copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync} from "node:fs";
import {dirname, join} from "node:path";

const DIST = "dist";
const shell = readFileSync(join(DIST, "index.html"), "utf8");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

function page(file, title, description) {
  let html = shell.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`);
  if (description) html = html.replace(/(<meta name="description" content=")[^"]*/, `$1${esc(description)}`);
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
const seasons = JSON.parse(readFileSync("public/cx/data/seasons.json", "utf8"));
const label = (s) => s.replace("-", "–");
page("cx/index.html", `Cyclocross ${label(seasons.current)} | jharg`,
  "Every World Cup, Superprestige, X²O Trofee, HG Cross, championship and National Trophy race, with UK start times, where to watch, results and videos.");
// /cx/<season>/ for every season, the current one included (it shows the same page as /cx/)
for (const {season} of seasons.seasons) {
  page(`cx/${season}/index.html`, `Cyclocross ${label(season)} | jharg`,
    season === seasons.current ? undefined : `The ${label(season)} cyclocross season: every race, its winners, full results and videos.`);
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
    page(`road/${year}/index.html`, `Road ${year} | jharg`, `The ${year} road season, men's and women's WorldTour.`);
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

console.log(`postbuild: ${n} results pages, ${seasons.seasons.length} season pages, ${roadPages} road pages, 9 app pages, 4 redirects`);
