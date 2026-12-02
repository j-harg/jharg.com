---
title: Race results
toc: false
---

```js
const r = await FileAttachment(`../data/results/${observable.params.race}.json`).json();
const season = await FileAttachment("../data/events.json").json();
const ev = season.events.find((e) => e.id === r.event_id);
const SERIES_COLOR = {wc: "#1E5FA0", sp: "#C57A4D", x2o: "#3B9C7C", hg: "#D9A441", champs: "#B8554A", nt: "#5A6477"};
const fmtDate = new Intl.DateTimeFormat("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
const dayLabel = r.date === r.end_date
  ? fmtDate.format(new Date(r.date + "T12:00:00Z"))
  : `${fmtDate.format(new Date(r.date + "T12:00:00Z"))} – ${fmtDate.format(new Date(r.end_date + "T12:00:00Z"))}`;
document.title = `${r.name} results | jharg`;
```

<div class="cx-back"><a href="../">← Season calendar</a></div>

# ${r.name}

```js
display(html`<div class="cx-meta" style="--series:${SERIES_COLOR[r.series]}">
  <span class="cx-badge">${season.series[r.series].short}${r.round ? ` · Round ${r.round}` : ""}</span>
  ${dayLabel} · ${r.place}, ${r.country}
</div>`);
```

```js
const KIND_LABEL = {highlights: "Highlights", full_race: "Full race", live_stream: "Race replay", interview: "Interviews"};
const vids = (ev?.videos ?? []).filter((v) => v.kind !== "interview");
display(vids.length ? html`<div class="cx-rvideos">${vids.map((v) => html`<a class="cx-rvideo" href="${v.url}" target="_blank" rel="noopener" title="${v.title}">
  <img src="https://i.ytimg.com/vi/${v.video_id}/mqdefault.jpg" alt="" loading="lazy">
  <span>▶ ${KIND_LABEL[v.kind]}${v.category && !["none", "mixed"].includes(v.category) ? ` · ${v.category}` : ""}<br><span class="cx-muted">${v.channel}</span></span>
</a>`)}</div>` : "");
```

```js
const cats = r.categories.map((c) => c.category);
const cat = view(Inputs.radio(cats, {value: cats[0], label: "Category"}));
```

```js
const query = view(Inputs.search(r.categories.find((c) => c.category === cat).riders, {
  placeholder: "Find a rider, nation or team…", columns: ["name", "nation", "team"]
}));
```

```js
const c = r.categories.find((c) => c.category === cat);
const hasTeams = c.riders.some((x) => x.team);
const podium = c.riders.filter((x) => x.rank && x.rank <= 3);
const finishers = c.riders.filter((x) => x.rank).length;
const out = c.riders.filter((x) => !x.rank);

display(html`<div class="cx-podium">${podium.map((x) => html`<div class="cx-step cx-step-${x.rank}">
  <div class="cx-step-rank">${["", "1st", "2nd", "3rd"][x.rank]}</div>
  <div class="cx-step-name">${x.name}</div>
  <div class="cx-muted cx-small">${x.nation}${x.gap ? ` · ${x.gap}` : x.time ? ` · ${x.time}` : ""}</div>
</div>`)}</div>`);

display(html`<div class="cx-muted cx-small">${finishers} classified${out.length ? `, ${out.length} DNF/DNS` : ""} · ${c.date !== r.date ? new Date(c.date + "T12:00:00Z").toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "short", timeZone: "UTC"}) + " · " : ""}British riders highlighted</div>`);

display(html`<div class="cx-table-wrap"><table class="cx-rtable">
  <thead><tr><th>Pos</th><th>Rider</th><th>Nat</th>${hasTeams ? html`<th>Team</th>` : ""}<th class="cx-num">Time</th><th class="cx-num">Gap</th></tr></thead>
  <tbody>${query.map((x) => html`<tr class="${x.nation === "GBR" ? "cx-gb" : ""} ${x.rank ? "" : "cx-out"}">
    <td>${x.rank ?? x.status ?? ""}</td>
    <td><b>${x.name}</b></td>
    <td>${x.nation}</td>
    ${hasTeams ? html`<td class="cx-small">${x.team ?? ""}</td>` : ""}
    <td class="cx-num">${x.time ?? ""}</td>
    <td class="cx-num">${x.gap ?? ""}</td>
  </tr>`)}</tbody>
</table></div>`);
```

---

```js
display(html`<div class="cx-muted cx-small">Results: <a href="${r.source.url}" target="_blank" rel="noopener">UCI DataRide</a> (${r.source.competition}), checked ${new Date(r.fetched_at).toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"})}. They're refreshed daily for a week after the race to pick up corrections. "lapped" = pulled out under the 80% rule but still classified.</div>`);
```

<style>
.cx-back { margin-top: 8px; font-size: var(--fs-small); }
.cx-meta { font-size: var(--fs-small); color: var(--ink-soft); margin-bottom: 16px; }
.cx-badge { color: var(--series); font-weight: 700; text-transform: uppercase; letter-spacing: var(--tracking-loose); font-size: var(--fs-micro); margin-right: 8px; }
.cx-muted { color: var(--ink-mute); }
.cx-small { font-size: var(--fs-micro); }
.cx-rvideos { display: flex; flex-wrap: wrap; gap: 12px; margin: 8px 0 20px; }
.cx-rvideo { display: flex; gap: 8px; align-items: center; border: 1px solid var(--ink); background: var(--chalk); padding: 4px 10px 4px 4px; font-size: var(--fs-small); color: inherit !important; box-shadow: var(--shadow-pop-sm); }
.cx-rvideo img { width: 96px; aspect-ratio: 16 / 9; object-fit: cover; }
.cx-podium { display: flex; gap: 12px; margin: 16px 0 8px; flex-wrap: wrap; }
.cx-step { border: 1px solid var(--ink); background: var(--chalk); padding: 8px 14px; min-width: 180px; box-shadow: var(--shadow-pop-sm); }
.cx-step-1 { border-top: 6px solid #D9A441; }
.cx-step-2 { border-top: 6px solid #9AA3B0; }
.cx-step-3 { border-top: 6px solid #B87A4B; }
.cx-step-rank { font-size: var(--fs-micro); text-transform: uppercase; letter-spacing: var(--tracking-loose); color: var(--ink-mute); }
.cx-step-name { font-weight: 700; font-size: 16px; }
.cx-table-wrap { overflow-x: auto; max-width: 100%; }
.cx-rtable { width: 100%; max-width: 900px; border-collapse: collapse; font-size: var(--fs-small); }
.cx-rtable th { text-align: left; border-bottom: 1px solid var(--ink); padding: 6px 8px; font-size: var(--fs-micro); text-transform: uppercase; letter-spacing: var(--tracking-loose); }
.cx-rtable td { padding: 4px 8px; border-bottom: 1px dashed color-mix(in srgb, var(--ink) 20%, transparent); }
.cx-rtable .cx-num { text-align: right; font-variant-numeric: tabular-nums; }
.cx-rtable tr.cx-gb td { background: var(--heeler-mist); }
.cx-rtable tr.cx-out td { color: var(--ink-mute); }
</style>
