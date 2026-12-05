import {type CSSProperties} from "react";
import {Badge, Card, Icon} from "../../gridline";
import {catShort, countdown, dayLabel, KIND_LABEL, raceTime, seriesVar, shortDate, thumb} from "./format";
import type {EventView} from "./data";
import type {Season, SeriesKey, Video} from "./types";
import {track} from "../../lib/analytics";
import {AddToCalendarMenu, type Feed} from "../../lib/AddToCalendar";

export const seriesStyle = (s: SeriesKey) => ({"--series": seriesVar(s)}) as CSSProperties;

export function SeriesTag({season, series, round}: {season: Season; series: SeriesKey; round?: number | null}) {
  return <span className="overline cx-series" style={seriesStyle(series)}>
    {season.series[series].short}{round ? ` · R${round}` : ""}
  </span>;
}

/** The two calendar feeds the pipeline writes to public/cx/ (cx/pipeline/cxpipe/build.py, render_ics). */
export const CX_FEEDS: Feed[] = [
  {key: "race_days", path: "/cx/races.ics", title: "Race days",
    blurb: "One all-day event per race, every season since 2018–19, with the elite start times in its title once they're out."},
  {key: "start_times", path: "/cx/start-times.ics", title: "Start times",
    blurb: "The elite women's and men's races as time blocks, with a reminder 30 minutes before (Apple and Outlook)."},
];

/** "Add to calendar" for the cx feeds. Sits beside the season picker. */
export const AddToCalendar = () => <AddToCalendarMenu feeds={CX_FEEDS} />;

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
