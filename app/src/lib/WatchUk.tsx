import {useState} from "react";
import {Icon} from "../gridline";
import {track} from "./analytics";
import "./watchuk.css";

/** "Watching in the UK", shared by /cx/ and /road/: a section closed until asked for. A page's "how to watch" links
 * (`href="#watch-uk"` with onClick={openWatchUk}) open it, and so does arriving at #watch-uk. */
export function WatchUk({section, children}: {section: string; children: React.ReactNode}) {
  const [openAtLoad] = useState(() => window.location.hash === "#watch-uk");
  return <details className="section watch-uk" id="watch-uk" open={openAtLoad || undefined}
    onToggle={(ev) => { if (ev.currentTarget.open) track("watch_uk_opened", {section}); }}>
    <summary><h2 className="heading-2">Watching in the UK</h2><Icon name="chevron-down" size={20} /></summary>
    {children}
  </details>;
}

/** Opens the page's "Watching in the UK" before the browser scrolls to it */
export function openWatchUk() {
  const d = document.getElementById("watch-uk");
  if (d instanceof HTMLDetailsElement) d.open = true;
}

/** The two ways to get TNT Sports, with prices (as of December 2026) */
export function TntWays() {
  return <ul>
    <li><strong>On TV:</strong> the TNT Sports channels, as an add-on to Sky, Virgin Media, BT or EE TV.</li>
    <li><strong>Streaming:</strong> the <a href="https://www.hbomax.com/gb/en" target="_blank" rel="noopener">HBO Max</a> app,
      on a plan with TNT Sports in it: £30.99 a month, or £25.99 a month for a year. HBO Max's cheaper plans
      have no sport.</li>
  </ul>;
}
