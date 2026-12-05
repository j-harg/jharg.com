import {useEffect, useRef, useState, type CSSProperties} from "react";
import {Badge, Card, Icon} from "../../gridline";
import {catShort, countdown, dayLabel, KIND_LABEL, raceTime, seriesVar, shortDate, thumb} from "./format";
import type {EventView} from "./data";
import type {Season, SeriesKey, Video} from "./types";
import {track} from "../../lib/analytics";

export const seriesStyle = (s: SeriesKey) => ({"--series": seriesVar(s)}) as CSSProperties;

export function SeriesTag({season, series, round}: {season: Season; series: SeriesKey; round?: number | null}) {
  return <span className="overline cx-series" style={seriesStyle(series)}>
    {season.series[series].short}{round ? ` · R${round}` : ""}
  </span>;
}

/** The two calendar feeds the pipeline writes to public/cx/ (cx/pipeline/cxpipe/build.py, render_ics). */
const FEEDS = [
  {key: "race_days", file: "races.ics", title: "Race days",
    blurb: "One all-day event per race, with the elite start times in its title once they're out."},
  {key: "start_times", file: "start-times.ics", title: "Start times",
    blurb: "The elite women's and men's races as time blocks, with a reminder 30 minutes before (Apple and Outlook)."},
] as const;

/** "Add to calendar" with a menu of the feeds and the ways to subscribe. Sits beside the season picker. */
export function AddToCalendar() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const chose = (feed: string, method: string) => { track("calendar_subscribed", {feed, method}); setOpen(false); };

  return <div className="cx-addcal" ref={root}>
    <button type="button" className="gl-btn" aria-expanded={open} aria-haspopup="true" aria-controls="cx-addcal-menu"
      onClick={() => setOpen((o) => !o)}>
      <Icon name="calendar" size={16} />Add to calendar<Icon name="chevron-down" size={16} />
    </button>
    {open && <div className="cx-addcal-menu" id="cx-addcal-menu">
      {FEEDS.map((f) => {
        const webcal = `webcal://jharg.com/cx/${f.file}`;
        return <section key={f.key} className="cx-addcal-feed" aria-label={f.title}>
          <p className="body-s cx-addcal-title">{f.title}</p>
          <p className="caption muted">{f.blurb}</p>
          <a href={webcal} onClick={() => chose(f.key, "webcal")}><Icon name="calendar" size={16} />Apple / Outlook</a>
          <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank"
            rel="noopener" onClick={() => chose(f.key, "google")}><Icon name="calendar" size={16} />Google Calendar</a>
          <a href={`/cx/${f.file}`} download onClick={() => chose(f.key, "download")}>
            <Icon name="download" size={16} />Download .ics</a>
        </section>;
      })}
      <p className="caption muted">Subscribe to either or both. They update themselves as the season changes.</p>
    </div>}
  </div>;
}

export function EventCard({e, season, today}: {e: EventView; season: Season; today: string}) {
  const uk = e.broadcast_uk;
  return <Card className="cx-card" style={seriesStyle(e.series)}
    eyebrow={`${season.series[e.series].short}${e.round ? ` · Round ${e.round}` : ""}`}
    title={e.name} subtitle={`${dayLabel(e)} · ${e.place}, ${e.country}`}
    actions={<Badge tone={e.live ? "live" : "neutral"}>{countdown(e, today)}</Badge>}>
    <div className="cx-card-times">
      {(["Elite Women", "Elite Men"] as const).map((c) => <div key={c}>
        <span className="overline muted">{c.replace("Elite ", "")}</span>
        <span className="data-l">{raceTime(e, c) ?? "TBC"}</span>
      </div>)}
    </div>
    <div className="cx-card-watch body-s">
      <Icon name="external" size={16} />
      <span>{uk?.where ?? "TBC"}{uk && uk.confidence !== "confirmed" && <span className="muted"> (check listings)</span>}</span>
    </div>
    {e.note && <div className="cx-note caption">{e.note}</div>}
  </Card>;
}

export type VideoWithEvent = Video & {event: EventView};

export function VideoGrid({videos, season}: {videos: VideoWithEvent[]; season: Season}) {
  return <div className="cx-videos">
    {videos.map((v) => <a key={v.video_id} className="cx-video" href={v.url} target="_blank" rel="noopener" title={v.title}
      onClick={() => track("video_opened", {kind: v.kind, race: v.event.id, channel: v.channel, from: "calendar"})}>
      <img src={thumb(v.video_id)} alt="" loading="lazy" />
      <div className="cx-video-body">
        <span className="overline cx-video-kind" style={seriesStyle(v.event.series)}>
          {KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}
        </span>
        <span className="label">{v.event.name}</span>
        <span className="caption muted">{v.channel} · {shortDate(v.published)} · {season.series[v.event.series].short}</span>
      </div>
    </a>)}
  </div>;
}

export function VideoChips({videos, race}: {videos: Video[]; race?: string}) {
  return <div className="cx-chips">
    {videos.map((v) => <a key={v.video_id} className="cx-chip" href={v.url} target="_blank" rel="noopener" title={v.title}
      onClick={() => track("video_opened", {kind: v.kind, race, channel: v.channel, from: "results"})}>
      <img src={thumb(v.video_id)} alt="" loading="lazy" />
      <span className="body-s">
        <span className="label">{KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}</span><br />
        <span className="caption muted">{v.channel}</span>
      </span>
    </a>)}
  </div>;
}
