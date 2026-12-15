import {Fragment, type CSSProperties} from "react";
import {Badge, Card, Icon} from "../../gridline";
import {Link} from "react-router";
import {cancelled, catShort, countdown, dayLabel, KIND_LABEL, raceTime, seriesVar, shortDate, supportTimes, timesUrl} from "./format";
import {HighlightLink} from "../../gridline/sport";
import type {EventView} from "./data";
import type {Season, SeriesKey, Video} from "./types";
import {track} from "../../lib/analytics";
import {AddToCalendarMenu, type Feed} from "../../lib/AddToCalendar";
import {openWatchUk} from "../../lib/WatchUk";
import {BLANK_THUMB} from "../../lib/spoilers";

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


/** "Expected: Van der Poel, Van Aert": the headline riders who've announced they'll ride a race still to come.
 * Nothing when nobody has. The page's sources line links where each calendar was announced. */
export function ExpectedRiders({e}: {e: EventView}) {
  if (e.done || cancelled(e) || !e.expected?.length) return null;
  return <div className="cx-expected">
    <span className="muted">Expected:</span> {e.expected.map((x, i) => <Fragment key={x.id}>
      {i > 0 && ", "}
      <span className="cx-nowrap">{x.road ? <Link className="tap" to={`/road/riders/${x.id}/`} title={`${x.name}: announced ${shortDate(x.announced)}`}>{x.short}</Link> : x.short}
      {x.unsure && <span className="muted"> (TBC)</span>}</span>
    </Fragment>)}
  </div>;
}

export function EventCard({e, season, today}: {e: EventView; season: Season; today: string}) {
  const uk = e.broadcast_uk, support = supportTimes(e), url = timesUrl(e);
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
    {(support || url) && <div className="cx-card-support caption muted">
      {support}{support && url && " · "}{url && <a className="tap" href={url} target="_blank" rel="noopener">Organiser's page</a>}
    </div>}
    <ExpectedRiders e={e} />
    <div className="cx-card-watch body-s">
      <Icon name="info" size={16} />
      <span>{uk?.where ?? "TBC"}{uk?.confidence === "likely" && <> · <a className="tap" href="#watch-uk" onClick={openWatchUk}>how to watch</a></>}</span>
    </div>
    {e.note && <div className="cx-note caption">{e.note}</div>}
  </Card>;
}

export type VideoWithEvent = Video & {event: EventView};

export function VideoGrid({videos, season}: {videos: VideoWithEvent[]; season: Season}) {
  return <div className="gs-video-grid">
    {/* a race whose result is hidden: no video title (they often name the winner) and no thumbnail */}
    {videos.map((v) => <HighlightLink key={v.video_id} layout="stack" id={v.video_id} url={v.url}
      tip={v.event.hidden ? undefined : v.title} thumb={v.event.hidden ? BLANK_THUMB : undefined}
      onOpen={() => track("video_opened", {kind: v.kind, race: v.event.id, channel: v.channel, from: "calendar"})}
      accent={seriesVar(v.event.series)} overline={<>{KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}</>}
      title={v.event.name} caption={`${v.channel} · ${shortDate(v.published)} · ${season.series[v.event.series].short}`} />)}
  </div>;
}

export function VideoChips({videos, race, hidden}: {videos: Video[]; race?: string; hidden?: boolean}) {
  return <div className="gs-video-chips">
    {videos.map((v) => <HighlightLink key={v.video_id} layout="chip" id={v.video_id} url={v.url}
      tip={hidden ? undefined : v.title} thumb={hidden ? BLANK_THUMB : undefined}
      onOpen={() => track("video_opened", {kind: v.kind, race, channel: v.channel, from: "results"})}
      title={<>{KIND_LABEL[v.kind]}{catShort(v.category) && ` · ${catShort(v.category)}`}</>} caption={v.channel} />)}
  </div>;
}
