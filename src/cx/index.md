---
title: Cyclocross 2026–27
---

# Cyclocross 2026–27

The whole season on one page: World Cup, Superprestige, X²O Trofee, HG Cross, the championships and the British National Trophy. It refreshes itself every day. Times are UK time.

```js
const data = await FileAttachment("data/events.json").json();
const TZ = data.display_tz;
const today = new Date().toISOString().slice(0, 10);

const SERIES_COLOR = {
  wc: "#1E5FA0", sp: "#C57A4D", x2o: "#3B9C7C", hg: "#D9A441", champs: "#B8554A", nt: "#5A6477"
};
const seriesShort = (s) => data.series[s].short;

const fmtDay = new Intl.DateTimeFormat("en-GB", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"});
const fmtTime = new Intl.DateTimeFormat("en-GB", {hour: "2-digit", minute: "2-digit", timeZone: TZ});
const fmtMonth = new Intl.DateTimeFormat("en-GB", {month: "long", year: "numeric", timeZone: "UTC"});

const dayLabel = (e) => {
  const a = fmtDay.format(new Date(e.date + "T12:00:00Z"));
  if (e.end_date === e.date) return a;
  return `${a} – ${fmtDay.format(new Date(e.end_date + "T12:00:00Z"))}`;
};
const raceTime = (e, cat) => {
  const r = e.races.find((r) => r.category === cat);
  return r?.start_utc ? fmtTime.format(new Date(r.start_utc)) : null;
};
const isDone = (e) => e.end_date < today;
const events = data.events.map((e) => ({...e, done: isDone(e)}));
```

```js
const webcal = "webcal://jharg.com/cx/races.ics";
display(html`<div class="cx-subscribe">
  <strong>Add it to your calendar.</strong>
  Every elite race with its start time and where to watch, with a 30-minute reminder.
  It updates itself as the season changes.
  <div class="cx-subscribe-links">
    <a href="${webcal}">Subscribe (Apple / Outlook)</a>
    <a href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener">Subscribe (Google)</a>
    <a href="https://jharg.com/cx/races.ics" download>Download .ics</a>
  </div>
</div>`);
```

## Next up

```js
const upcoming = events.filter((e) => !e.done && e.confirmed);
// Everything on the next three race days
const nextDays = [...new Set(upcoming.map((e) => e.date))].slice(0, 3);
const nextEvents = upcoming.filter((e) => nextDays.includes(e.date));

function countdown(e) {
  const days = Math.round((new Date(e.date + "T00:00:00Z") - new Date(today + "T00:00:00Z")) / 864e5);
  if (e.date <= today && e.end_date >= today) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

display(html`<div class="cx-cards">${nextEvents.map((e) => html`<div class="cx-card" style="--series:${SERIES_COLOR[e.series]}">
  <div class="cx-card-top"><span class="cx-badge">${seriesShort(e.series)}${e.round ? ` · R${e.round}` : ""}</span><span class="cx-when">${countdown(e)}</span></div>
  <div class="cx-card-name">${e.name}</div>
  <div class="cx-card-meta">${dayLabel(e)} · ${e.place}, ${e.country}</div>
  <div class="cx-card-times">${["Elite Women", "Elite Men"].map((c) => html`<span>${c.replace("Elite ", "")} <b>${raceTime(e, c) ?? "time TBC"}</b></span>`)}</div>
  <div class="cx-card-watch">📺 ${e.broadcast_uk?.where ?? "TBC"}${e.broadcast_uk && e.broadcast_uk.confidence !== "confirmed" ? html` <span class="cx-muted">(check listings)</span>` : ""}</div>
  ${e.note ? html`<div class="cx-note">${e.note}</div>` : ""}
</div>`)}</div>`);
```

## Latest videos

```js
const KIND_LABEL = {highlights: "Highlights", full_race: "Full race", live_stream: "Race replay", interview: "Interviews"};
const catShort = (c) => ({"Elite Women": "Women", "Elite Men": "Men", "U23 Women": "U23 W", "U23 Men": "U23 M",
  "Junior Women": "Junior W", "Junior Men": "Junior M", mixed: "", none: ""}[c] ?? c);
const allVideos = events.flatMap((e) => (e.videos ?? []).map((v) => ({...v, event: e})))
  .filter((v) => v.kind !== "interview")
  .sort((a, b) => d3.descending(a.published, b.published));
const latest = allVideos.slice(0, 8);

display(latest.length ? html`<div class="cx-videos">${latest.map((v) => html`<a class="cx-video" href="${v.url}" target="_blank" rel="noopener">
  <img src="https://i.ytimg.com/vi/${v.video_id}/mqdefault.jpg" alt="" loading="lazy">
  <div class="cx-video-kind" style="--series:${SERIES_COLOR[v.event.series]}">${KIND_LABEL[v.kind]}${catShort(v.category) ? ` · ${catShort(v.category)}` : ""}</div>
  <div class="cx-video-name">${v.event.name}</div>
  <div class="cx-muted cx-small">${v.channel} · ${fmtDay.format(new Date(v.published))}</div>
</a>`)}</div>` : html`<p class="cx-muted">Videos appear here as the official channels post them.</p>`);
```

## The season

```js
const seriesKeys = Object.keys(data.series);
const picked = view(Inputs.checkbox(seriesKeys, {
  label: "Series", value: seriesKeys, format: (s) => seriesShort(s)
}));
```

```js
const showDone = view(Inputs.toggle({label: "Show completed races", value: true}));
```

```js
const shown = events.filter((e) => picked.includes(e.series) && (showDone || !e.done));
```

```js
display(Plot.plot({
  width,
  height: 230,
  marginLeft: 120,
  x: {type: "utc", label: null, grid: true},
  y: {domain: seriesKeys.filter((s) => picked.includes(s)), tickFormat: seriesShort, label: null},
  marks: [
    Plot.ruleX([new Date(today)], {stroke: "var(--muff-rust)", strokeDasharray: "4,3"}),
    Plot.text([new Date(today)], {x: (d) => d, frameAnchor: "top", text: () => "today", dy: -2, fill: "var(--muff-rust)", fontSize: 10}),
    Plot.link(shown.filter((e) => e.end_date !== e.date), {
      x1: (e) => new Date(e.date), x2: (e) => new Date(e.end_date), y1: "series", y2: "series",
      stroke: (e) => SERIES_COLOR[e.series], strokeWidth: 6
    }),
    Plot.dot(shown, {
      x: (e) => new Date(e.date), y: "series", r: 6,
      stroke: (e) => SERIES_COLOR[e.series],
      fill: (e) => (e.done ? SERIES_COLOR[e.series] : "var(--cream-paper)"),
      strokeWidth: 2,
      tip: true,
      title: (e) => `${e.name}\n${dayLabel(e)} · ${e.place}, ${e.country}` +
        (e.winners?.["Elite Women"] ? `\nW: ${e.winners["Elite Women"]}` : "") +
        (e.winners?.["Elite Men"] ? `\nM: ${e.winners["Elite Men"]}` : "")
    })
  ]
}));
```

<div class="cx-muted cx-small">Filled dot = completed · hollow = upcoming · bar = multi-day event</div>

```js
const byMonth = d3.groups(shown, (e) => e.date.slice(0, 7));

const watchCell = (e) => {
  const uk = e.broadcast_uk;
  const be = e.broadcast_be?.length ? html`<div class="cx-muted cx-small">BE: ${e.broadcast_be.join(", ")}</div>` : "";
  return html`${uk ? uk.where : "—"}${be}`;
};
const resultCell = (e) => {
  const w = e.winners ?? {};
  const link = e.results ? html`<div class="cx-small"><a href="${e.results.page}">Full results (${Object.keys(e.results.podiums).length} categories) →</a></div>` : "";
  if (!w["Elite Women"] && !w["Elite Men"]) return e.done ? (link || html`<span class="cx-muted">results soon</span>`) : "";
  return html`${w["Elite Women"] ? html`<div>W: ${w["Elite Women"]}</div>` : ""}${w["Elite Men"] ? html`<div>M: ${w["Elite Men"]}</div>` : ""}${link}`;
};
const videoCell = (e) => {
  const vs = (e.videos ?? []).filter((v) => v.kind !== "interview");
  if (!vs.length) return e.done ? html`<span class="cx-muted cx-small">none yet</span>` : "";
  const ch = (c) => ({"TNT Sports Cycling": "TNT", "Flanders Classics": "FC", "X²O Badkamers Trofee": "X²O",
    "Golazo Group": "Golazo", "British Cycling": "BC"}[c] ?? c);
  return html`${vs.slice(0, 8).map((v) => html`<div class="cx-nowrap"><a href="${v.url}" target="_blank" rel="noopener" title="${v.title} (${v.channel})">▶ ${KIND_LABEL[v.kind]}${catShort(v.category) ? ` · ${catShort(v.category)}` : ""}</a> <span class="cx-muted cx-small">${ch(v.channel)}</span></div>`)}`;
};
const timesCell = (e) => {
  const w = raceTime(e, "Elite Women"), m = raceTime(e, "Elite Men");
  const others = e.races.filter((r) => !r.category.startsWith("Elite")).map((r) => r.category);
  const groups = [others.some((c) => c.startsWith("U23")) && "U23", others.some((c) => c.startsWith("Junior")) && "juniors"].filter(Boolean);
  return html`${w || m ? html`<div class="cx-nowrap">W ${w ?? "TBC"} · M ${m ?? "TBC"}</div>` : html`<span class="cx-muted">TBC</span>`}
    ${groups.length ? html`<div class="cx-muted cx-small" title="${others.join(", ")}">+ ${groups.join(" & ")}${e.categories_confirmed ? "" : "?"}</div>` : ""}`;
};

display(html`<div class="cx-table-wrap"><table class="cx-table">
  <thead><tr><th>Date</th><th>Race</th><th>Start (UK)</th><th>Watch (UK)</th><th>Winners</th><th>Video</th></tr></thead>
  ${byMonth.map(([month, evs]) => html`<tbody>
    <tr class="cx-month"><td colspan="6">${fmtMonth.format(new Date(month + "-15T12:00:00Z"))}</td></tr>
    ${evs.map((e) => html`<tr class="${e.done ? "cx-done" : ""} ${e.date <= today && e.end_date >= today ? "cx-today" : ""}">
      <td class="cx-nowrap">${dayLabel(e)}</td>
      <td><span class="cx-dot" style="background:${SERIES_COLOR[e.series]}"></span><b>${e.name}</b>${e.confirmed ? "" : html` <span class="cx-tbc">TBC</span>`}
        <div class="cx-muted cx-small">${seriesShort(e.series)}${e.round ? ` R${e.round}` : ""} · ${e.place}, ${e.country}</div>
        ${e.note ? html`<div class="cx-note">${e.note}</div>` : ""}</td>
      <td>${timesCell(e)}</td>
      <td>${watchCell(e)}</td>
      <td>${resultCell(e)}</td>
      <td>${videoCell(e)}</td>
    </tr>`)}
  </tbody>`)}
</table></div>`);
```

---

<div class="cx-muted cx-small">

**How this page works.** A scheduled job rebuilds it every day from public sources. The calendar, elite start times (converted from Belgian time) and winners come from [Sporza's season calendar](https://sporza.be/nl/2026/09/29/wanneer-is-welke-cross-en-welke-wedstrijden-zijn-live-bij-sporza-dit-is-de-complete-veldritkalender-2026-2027~1790685673220/). World Cup rounds and categories come from [Wikipedia](https://en.wikipedia.org/wiki/2026%E2%80%9327_UCI_Cyclo-cross_World_Cup), and the National Trophy from [Wikipedia's season page](https://en.wikipedia.org/wiki/2026%E2%80%9327_UCI_Cyclo-cross_season). UK broadcasters are set once per season and can change round to round, so check listings. "BE" lists Belgian broadcasters, which are geo-locked. A "?" after the support categories means they haven't been confirmed for that event.

</div>

```js
display(html`<div class="cx-muted cx-small">Data last changed ${new Date(data.generated_at).toLocaleString("en-GB", {timeZone: TZ, dateStyle: "medium", timeStyle: "short"})}.</div>`);
```

<style>
.cx-subscribe { border: 1px solid var(--ink); box-shadow: var(--shadow-pop-sm); background: var(--chalk); padding: 12px 16px; margin: 16px 0; max-width: 780px; }
.cx-subscribe-links { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 8px; }
.cx-subscribe-links a { border: 1px solid var(--ink); padding: 2px 10px; background: var(--cream-paper); }
.cx-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.cx-card { border: 1px solid var(--ink); border-top: 6px solid var(--series); background: var(--chalk); padding: 12px 14px; box-shadow: var(--shadow-pop-sm); }
.cx-card-top { display: flex; justify-content: space-between; font-size: var(--fs-micro); text-transform: uppercase; letter-spacing: var(--tracking-loose); }
.cx-badge { color: var(--series); font-weight: 700; }
.cx-when { color: var(--ink-mute); }
.cx-card-name { font-weight: 700; font-size: 17px; margin: 6px 0 2px; }
.cx-card-meta, .cx-card-watch { font-size: var(--fs-small); color: var(--ink-soft); }
.cx-card-times { display: flex; gap: 16px; margin: 8px 0; font-size: var(--fs-small); }
.cx-note { font-size: var(--fs-micro); color: var(--ink-mute); margin-top: 4px; font-style: italic; }
.cx-muted { color: var(--ink-mute); }
.cx-small { font-size: var(--fs-micro); }
.cx-table-wrap { overflow-x: auto; max-width: 100%; }
.cx-table { width: 100%; border-collapse: collapse; font-size: var(--fs-small); max-width: none; }
.cx-table th { text-align: left; border-bottom: 1px solid var(--ink); padding: 6px 8px; font-size: var(--fs-micro); text-transform: uppercase; letter-spacing: var(--tracking-loose); }
.cx-table td { padding: 6px 8px; border-bottom: 1px dashed color-mix(in srgb, var(--ink) 25%, transparent); vertical-align: top; }
.cx-table tr.cx-month td { font-weight: 700; padding-top: 18px; border-bottom: 1px solid var(--ink); text-transform: uppercase; letter-spacing: var(--tracking-loose); font-size: var(--fs-micro); }
.cx-table tr.cx-done td { opacity: 0.6; }
.cx-table tr.cx-today td { background: var(--heeler-mist); }
.cx-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
.cx-nowrap { white-space: nowrap; }
.cx-videos { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
.cx-video { display: block; color: inherit !important; border: 1px solid var(--ink); background: var(--chalk); box-shadow: var(--shadow-pop-sm); }
.cx-video:hover { box-shadow: var(--shadow-pop); }
.cx-video img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-bottom: 1px solid var(--ink); }
.cx-video-kind { font-size: var(--fs-micro); text-transform: uppercase; letter-spacing: var(--tracking-loose); color: var(--series); font-weight: 700; padding: 6px 10px 0; }
.cx-video-name { font-weight: 600; font-size: var(--fs-small); padding: 0 10px; }
.cx-video .cx-small { padding: 0 10px 8px; }
.cx-tbc { font-size: var(--fs-micro); border: 1px solid var(--signal-amber); color: var(--bingo-deep); padding: 0 4px; }
</style>
