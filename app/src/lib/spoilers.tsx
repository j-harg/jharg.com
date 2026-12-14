import {useSyncExternalStore} from "react";
import {SegmentedControl} from "../gridline";
import {track} from "./analytics";
import "./spoilers.css";

/* Spoiler hiding, shared by /road/ and /cx/. Off unless a visitor turns it on (remembered in the browser, like
 * Day/Night: "jharg-spoilers" = "hide"). When on, a result from the last FRESH_DAYS days, or from a race under way,
 * is hidden until "Show result" is tapped; that reveals the race (every stage of it) for this visit only.
 * Keys name a race: "road:<race>/<year>", "cx:<event id>". Where each page hides what: docs/spoilers.md. */

export const FRESH_DAYS = 3;
const KEY = "jharg-spoilers";

function stored(): boolean {
  try { return localStorage.getItem(KEY) === "hide"; } catch { return false; }
}

let hide = stored();
const revealed = new Set<string>();
const subs = new Set<() => void>();
let version = 0;
const emit = () => { version++; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function setSpoilersHidden(v: boolean) {
  hide = v;
  try { if (v) localStorage.setItem(KEY, "hide"); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  revealed.clear();
  emit();
}

export function revealSpoiler(key: string, section: string) {
  revealed.add(key);
  track("spoiler_revealed", {section});
  emit();
}

/** Today in the visitor's time zone, as "2027-01-21" */
export const localToday = () => new Date().toLocaleDateString("en-CA");

/** The first day whose results count as fresh: today and the FRESH_DAYS days before it */
function freshSince(today: string): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - FRESH_DAYS);
  return d.toISOString().slice(0, 10);
}

export interface Spoilers {
  /** the switch is on */
  on: boolean;
  /** a race's result is hidden: the switch is on, it wasn't revealed, and its last result (a date, or "now" for a
   * race under way) is fresh */
  hidden: (key: string, last: string | "now" | null | undefined) => boolean;
  /** a result from that day counts as recent */
  fresh: (day: string) => boolean;
}

/** Re-renders when the switch is flipped or a race is revealed */
export function useSpoilers(): Spoilers {
  useSyncExternalStore(subscribe, () => version);
  const today = localToday(), since = freshSince(today);
  return {
    on: hide,
    hidden: (key, last) => hide && !revealed.has(key) && last != null && (last === "now" || last >= since),
    fresh: (day) => day >= since,
  };
}

/** "Results: Show / Hide", near the top of the road and cx pages that show results */
export function SpoilerSwitch({section}: {section: string}) {
  const {on} = useSpoilers();
  return <div className="spoiler-switch">
    <span className="caption muted">Results</span>
    <SegmentedControl label="Results" value={on ? "hide" : "show"}
      onChange={(v) => { setSpoilersHidden(v === "hide"); track("spoilers_switched", {hide: v === "hide", section}); }}
      options={[{value: "show", label: "Show"}, {value: "hide", label: "Hide recent"}]} />
    {on && <span className="caption muted spoiler-note">The last {FRESH_DAYS} days' results are hidden until you tap them.</span>}
  </div>;
}

/** In place of a hidden result: a button that reveals the race */
export function ShowResult({k, section, label = "Show result"}: {k: string; section: string; label?: string}) {
  return <button type="button" className="spoiler-show tap caption" onClick={(ev) => {
    ev.preventDefault(); ev.stopPropagation(); revealSpoiler(k, section);
  }}>{label}</button>;
}

/** A transparent 16:9 picture, given to a hidden race's highlight link in place of YouTube's thumbnail (which often
 * shows the winner) */
export const BLANK_THUMB = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='180'/%3E";
