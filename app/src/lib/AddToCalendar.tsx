import {useEffect, useId, useRef, useState} from "react";
import {Icon} from "../gridline";
import {track} from "./analytics";
import "./addcal.css";

/** A calendar feed in public/: `path` is its URL on the site ("/cx/races.ics"). */
export interface Feed { key: string; path: string; title: string; blurb: string }

/** "Add to calendar": a button opening a menu of the feeds and the ways to subscribe to each (Apple/Outlook by
 * webcal, Google by its subscribe link, or the file). Used by /cx/ and /road/. */
export function AddToCalendarMenu({feeds}: {feeds: Feed[]}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const chose = (feed: string, method: string) => { track("calendar_subscribed", {feed, method}); setOpen(false); };

  return <div className="addcal" ref={root}>
    <button type="button" className="gl-btn" aria-expanded={open} aria-haspopup="true" aria-controls={id}
      onClick={() => setOpen((o) => !o)}>
      <Icon name="calendar" size={16} />Add to calendar<Icon name="chevron-down" size={16} />
    </button>
    {open && <div className="addcal-menu" id={id}>
      {feeds.map((f) => {
        const webcal = `webcal://jharg.com${f.path}`;
        return <section key={f.key} className="addcal-feed" aria-label={f.title}>
          <p className="body-s addcal-title">{f.title}</p>
          <p className="caption muted">{f.blurb}</p>
          <a href={webcal} onClick={() => chose(f.key, "webcal")}><Icon name="calendar" size={16} />Apple / Outlook</a>
          <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank"
            rel="noopener" onClick={() => chose(f.key, "google")}><Icon name="calendar" size={16} />Google Calendar</a>
          <a href={f.path} download onClick={() => chose(f.key, "download")}>
            <Icon name="download" size={16} />Download .ics</a>
        </section>;
      })}
      <p className="caption muted">{feeds.length > 1 ? "Subscribe to either or both. They update themselves as the season changes."
        : "It updates itself as the calendar changes."}</p>
    </div>}
  </div>;
}
