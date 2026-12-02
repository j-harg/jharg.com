// Site analytics: PostHog in cookieless mode. Nothing is stored in the visitor's browser (no cookies,
// no local storage); PostHog's servers tell visitors apart with a privacy-preserving hash, so no
// consent banner is needed. The project (EU cloud) must have cookieless mode switched on in its
// settings, or PostHog drops these events.
//
// Everything else in the app calls `track()`; nothing imports posthog-js directly, so changing
// provider means changing this file.
import {useEffect, useRef} from "react";
import type {PostHog} from "posthog-js";

/** Project API key. It's public by design: it can only send events, not read them. */
const KEY = "phc_ogb6cADqU8Mx2z6p9vjmTeDnXdwUHv65t2rUw5cuVWjB";

/**
 * Analytics runs on the live site only, with two switches in the URL:
 * - `?analytics=off` stops this browser being counted, from now on (for the site owner's own visits).
 *   It's the one thing ever stored, and only in a browser that asked for it. It turns GoatCounter
 *   off too (its `skipgc` flag). `?analytics=on` undoes it.
 * - `?analytics=debug` sends events from any host for this tab's session, logging them to the console.
 */
function mode(): "live" | "debug" | "off" {
  const live = /^(www\.)?jharg\.com$/.test(location.hostname);
  try {
    const q = new URLSearchParams(location.search).get("analytics");
    if (q === "off") {
      localStorage.setItem("jharg-analytics", "off");
      localStorage.setItem("skipgc", "t");
      sessionStorage.removeItem("jharg-analytics");
      console.info("jharg: analytics off for this browser. ?analytics=on to undo.");
    }
    if (q === "on" || q === "debug") {
      localStorage.removeItem("jharg-analytics");
      localStorage.removeItem("skipgc");
      sessionStorage.removeItem("jharg-analytics");
      if (q === "on") console.info("jharg: analytics on for this browser.");
    }
    if (q === "debug") sessionStorage.setItem("jharg-analytics", "debug");
    if (localStorage.getItem("jharg-analytics") === "off") return "off";
    if (sessionStorage.getItem("jharg-analytics") === "debug") return "debug";
  } catch { /* storage blocked: the switches don't stick, but the default below still holds */ }
  return live ? "live" : "off";
}

let ph: PostHog | null = null;
let off = false;
let queue: [string, Record<string, unknown> | undefined][] = [];

/** Load PostHog once the page has had a chance to draw, so it never delays the first view. */
export function startAnalytics() {
  const m = mode();
  if (m === "off") { off = true; queue = []; return; }
  const load = async () => {
    const {posthog} = await import("posthog-js");
    posthog.init(KEY, {
      api_host: "https://eu.i.posthog.com",
      ui_host: "https://eu.posthog.com",
      defaults: "2026-08-30",
      cookieless_mode: "always",
      // a page view on every route change, not just full page loads
      capture_pageview: "history_change",
      // events sent while testing locally are flagged, so "filter out internal and test users" hides them
      internal_or_test_user_hostname: /^(localhost|127\.0\.0\.1)$/,
      debug: m === "debug",
      // aggregate extras, all within the cookieless promise (rage clicks are on by default)
      capture_performance: {web_vitals: true, network_timing: false}, // page speed per page
      capture_dead_clicks: true, // clicks on things that look clickable but aren't
      capture_exceptions: true, // JavaScript errors visitors hit
      capture_heatmaps: true, // click and scroll maps, seen through the PostHog toolbar
      // only what we use: no replays (they need cookies anyway), surveys, flags or experiments
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      advanced_disable_flags: true,
    });
    ph = posthog;
    for (const [event, props] of queue) ph.capture(event, props);
    queue = [];
  };
  const idle = (window as {requestIdleCallback?: (cb: () => void, o?: {timeout: number}) => void}).requestIdleCallback;
  if (idle) idle(() => void load(), {timeout: 3000}); else setTimeout(() => void load(), 1000);
}

/**
 * Record something a visitor did. Names are snake_case verbs in the past tense (`region_selected`);
 * properties are plain values. Safe to call before PostHog has loaded, and a no-op when analytics is off.
 */
export function track(event: string, props?: Record<string, string | number | boolean | undefined>) {
  if (off) return;
  if (ph) ph.capture(event, props);
  else if (queue.length < 50) queue.push([event, props]);
}

/**
 * `track` the first time any of `values` changes from what it was on mount, e.g. someone touching a
 * calculator. Compares values rather than counting renders, so StrictMode's double effects can't fire it.
 */
export function useTrackFirstChange(values: unknown[], event: string, props?: Record<string, string | number | boolean | undefined>) {
  const initial = useRef(JSON.stringify(values));
  const sent = useRef(false);
  const now = JSON.stringify(values);
  useEffect(() => {
    if (sent.current || now === initial.current) return;
    sent.current = true;
    track(event, props);
  }, [now]);
}
