# /// script
# requires-python = ">=3.11"
# dependencies = ["google-auth", "requests"]
# ///
"""The weekly look at how jharg.com is doing: Google Search Console (what people searched for, and whether Google
can find the pages) and PostHog (what visitors did), plus a health check of the live site.

    uv run analytics/weekly.py              # the last full week, Monday to Sunday
    uv run analytics/weekly.py --end 2026-12-20

Writes, all kept out of git (the repo is public; these are the owner's figures):
    analytics/data/<week end>/{search.json, visits.json, health.json}   everything pulled, as it came
    analytics/reports/<week end>.md                                      the week in tables, with last week beside it
    analytics/history.csv                                                one line a week, to see trends over months
The written-up "what it means" is added to the report by Claude afterwards (analytics/README.md).

Keys, in ~/.zshrc, never in the repo (analytics/README.md says how to make them):
    GSC_KEY_FILE                 a Google service account's key file, added to Search Console as a restricted user
                                 (default ~/.config/jharg/search-console-key.json)
    POSTHOG_PERSONAL_API_KEY     a PostHog personal API key with read access to queries
    POSTHOG_PROJECT_ID           the project's number (in its address: eu.posthog.com/project/<number>)
A source without its key is left out of the report, with a line saying so.
"""
import argparse
import csv
import json
import os
import random
import re
import sys
import urllib.parse
from datetime import date, timedelta
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
SITE = "https://jharg.com"
GSC_SITE = "sc-domain:jharg.com"
POSTHOG = "https://eu.posthog.com"
HOSTS = "('jharg.com', 'www.jharg.com')"

# pages Google is asked about every week (URL inspection): one of each kind, and the sections' front pages
KEY_PAGES = ["/", "/cx/", "/road/", "/riders/", "/energy/", "/energy/duos/", "/energy/tnuos/", "/energy/aahedc/",
             "/energy/electricity-pricing/", "/cx/stats/", "/road/races/"]
SAMPLE = 25  # and this many more, picked at random from the sitemap each week, to estimate how much is indexed


# ---------------------------------------------------------------- Search Console

def gsc_session():
    key = Path(os.environ.get("GSC_KEY_FILE", "~/.config/jharg/search-console-key.json")).expanduser()
    if not key.exists():
        return None, f"no Search Console key at {key}"
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account
    creds = service_account.Credentials.from_service_account_file(
        str(key), scopes=["https://www.googleapis.com/auth/webmasters.readonly"])
    return AuthorizedSession(creds), None


def gsc_query(s, start: date, end: date, dims: list[str], limit: int = 1000) -> list[dict]:
    url = f"https://www.googleapis.com/webmasters/v3/sites/{urllib.parse.quote(GSC_SITE, safe='')}/searchAnalytics/query"
    r = s.post(url, json={"startDate": start.isoformat(), "endDate": end.isoformat(), "dimensions": dims,
                          "rowLimit": limit, "dataState": "all", "type": "web"})
    r.raise_for_status()
    return [{**dict(zip(dims, row["keys"])), **{k: row[k] for k in ("clicks", "impressions", "ctr", "position")}}
            for row in r.json().get("rows", [])]


def search(start: date, end: date, sitemap_paths: list[str]) -> dict:
    s, why = gsc_session()
    if not s:
        return {"skipped": why}
    prev = (start - timedelta(days=7), start - timedelta(days=1))
    out = {"week": [start.isoformat(), end.isoformat()], "errors": []}

    def get(name, fn):
        try:
            out[name] = fn()
        except Exception as e:  # one failing call shouldn't lose the rest of the week
            out["errors"].append(f"{name}: {e}")

    get("totals", lambda: gsc_query(s, start, end, []))
    get("totals_prev", lambda: gsc_query(s, *prev, []))
    get("by_day", lambda: gsc_query(s, start, end, ["date"]))
    get("queries", lambda: gsc_query(s, start, end, ["query"]))
    get("queries_prev", lambda: gsc_query(s, *prev, ["query"]))
    get("pages", lambda: gsc_query(s, start, end, ["page"]))
    get("query_page", lambda: gsc_query(s, start, end, ["query", "page"], 5000))
    get("countries", lambda: gsc_query(s, start, end, ["country"], 50))
    get("devices", lambda: gsc_query(s, start, end, ["device"]))
    get("sitemaps", lambda: s.get(f"https://www.googleapis.com/webmasters/v3/sites/"
                                  f"{urllib.parse.quote(GSC_SITE, safe='')}/sitemaps").json().get("sitemap", []))

    # is Google indexing the site? Ask about the key pages and a fresh random sample
    rng = random.Random(end.isoformat())
    paths = KEY_PAGES + rng.sample([p for p in sitemap_paths if p not in KEY_PAGES], min(SAMPLE, len(sitemap_paths)))
    out["inspected"] = []
    for p in paths:
        try:
            r = s.post("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
                       json={"inspectionUrl": SITE + p, "siteUrl": GSC_SITE})
            r.raise_for_status()
            st = r.json()["inspectionResult"].get("indexStatusResult", {})
            out["inspected"].append({"path": p, "key": p in KEY_PAGES, **{k: st.get(k) for k in (
                "verdict", "coverageState", "indexingState", "pageFetchState", "robotsTxtState", "lastCrawlTime",
                "googleCanonical", "userCanonical", "crawledAs")}})
        except Exception as e:
            out["errors"].append(f"inspect {p}: {e}")
    return out


# ---------------------------------------------------------------- PostHog

def hogql(q: str) -> list[list]:
    r = requests.post(f"{POSTHOG}/api/projects/{os.environ['POSTHOG_PROJECT_ID']}/query/",
                      headers={"Authorization": f"Bearer {os.environ['POSTHOG_PERSONAL_API_KEY']}"},
                      json={"query": {"kind": "HogQLQuery", "query": q}}, timeout=120)
    if not r.ok:
        raise RuntimeError(f"{r.status_code} {r.text[:300]}")
    return r.json()["results"]


def visits(start: date, end: date) -> dict:
    if not (os.environ.get("POSTHOG_PERSONAL_API_KEY") and os.environ.get("POSTHOG_PROJECT_ID")):
        return {"skipped": "no POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID"}
    prev = start - timedelta(days=7)

    def when(a: date, b: date) -> str:
        return (f"timestamp >= toDateTime('{a} 00:00:00') and timestamp < toDateTime('{b + timedelta(days=1)} 00:00:00') "
                f"and properties.$host in {HOSTS}")

    w, wp = when(start, end), when(prev, start - timedelta(days=1))
    pv = "event = '$pageview'"
    # Cookieless: PostHog tells visitors apart by a hash that changes every day, so a "visitor" is one person on
    # one day. A week's visitors are the sum of each day's; nobody can be followed from one day to the next.
    queries = {
        "by_day": f"select toDate(timestamp) d, count() views, count(distinct distinct_id) visitors, "
                  f"count(distinct properties.$session_id) visits from events where {pv} and {w} group by d order by d",
        "totals_prev": f"select count() views, count(distinct concat(toString(toDate(timestamp)), distinct_id)) visitors, "
                       f"count(distinct properties.$session_id) visits from events where {pv} and {wp}",
        "pages": f"select properties.$pathname p, count() views, count(distinct properties.$session_id) visits "
                 f"from events where {pv} and {w} group by p order by views desc limit 200",
        "entries": f"select p, count() visits from (select argMin(properties.$pathname, timestamp) p from events "
                   f"where {pv} and {w} group by properties.$session_id) group by p order by visits desc limit 100",
        "referrers": f"select r, count() visits from (select argMin(properties.$referring_domain, timestamp) r from events "
                     f"where {pv} and {w} group by properties.$session_id) group by r order by visits desc limit 50",
        "utm": f"select properties.utm_source s, properties.utm_campaign c, count() views from events "
               f"where {pv} and {w} and s is not null group by s, c order by views desc limit 30",
        "visit_depth": f"select n, count() visits from (select count() n from events where {pv} and {w} "
                       f"group by properties.$session_id) group by n order by n",
        "countries": f"select properties.$geoip_country_code c, count(distinct properties.$session_id) visits "
                     f"from events where {pv} and {w} group by c order by visits desc limit 30",
        "devices": f"select properties.$device_type t, count(distinct properties.$session_id) visits "
                   f"from events where {pv} and {w} group by t order by visits desc",
        "actions": f"select event, count() n, count(distinct properties.$session_id) visits, "
                   f"groupUniqArray(10)(properties.$pathname) pages from events "
                   f"where {w} and not startsWith(event, '$') group by event order by n desc",
        "actions_prev": f"select event, count() n from events where {wp} and not startsWith(event, '$') group by event",
        "action_detail": f"select event, toJSONString(properties) props from events "
                         f"where {w} and not startsWith(event, '$') order by timestamp desc limit 300",
        "errors": f"select toString(properties.$exception_types) t, toString(properties.$exception_values) v, "
                  f"properties.$pathname p, count() n from events where event = '$exception' and {w} "
                  f"group by t, v, p order by n desc limit 30",
        "dead_clicks": f"select properties.$pathname p, substring(elements_chain, 1, 160) el, count() n from events "
                       f"where event = '$dead_click' and {w} group by p, el order by n desc limit 30",
        "rage_clicks": f"select properties.$pathname p, substring(elements_chain, 1, 160) el, count() n from events "
                       f"where event = '$rageclick' and {w} group by p, el order by n desc limit 30",
        "speed": f"select properties.$pathname p, count() n, "
                 f"quantile(0.75)(toFloat(properties.$web_vitals_LCP_value)) lcp_ms, "
                 f"quantile(0.75)(toFloat(properties.$web_vitals_INP_value)) inp_ms, "
                 f"quantile(0.75)(toFloat(properties.$web_vitals_CLS_value)) cls "
                 f"from events where event = '$web_vitals' and {w} group by p order by n desc limit 40",
    }
    out = {"week": [start.isoformat(), end.isoformat()], "errors": []}
    for name, q in queries.items():
        try:
            out[name] = hogql(q)
        except Exception as e:
            out["errors"].append(f"{name}: {e}")
    return out


# ---------------------------------------------------------------- the live site

def health() -> dict:
    out: dict = {"errors": []}
    try:
        robots = requests.get(f"{SITE}/robots.txt", timeout=30).text
        out["robots_names_sitemap"] = "sitemap.xml" in robots
        sm = requests.get(f"{SITE}/sitemap.xml", timeout=60)
        locs = re.findall(r"<loc>([^<]+)</loc>", sm.text)
        out["sitemap_urls"] = len(locs)
        out["sitemap_by_section"] = {}
        for u in locs:
            sec = "/" + (urllib.parse.urlparse(u).path.strip("/").split("/")[0] or "")
            out["sitemap_by_section"][sec] = out["sitemap_by_section"].get(sec, 0) + 1
        out["sitemap_paths"] = [urllib.parse.urlparse(u).path for u in locs]
    except Exception as e:
        out["errors"].append(f"sitemap: {e}")
        out["sitemap_paths"] = []
    # every key page answers, says what it is, and names itself as the address to index
    out["pages"] = []
    for p in KEY_PAGES:
        try:
            r = requests.get(SITE + p, timeout=30)
            canon = re.search(r'<link rel="canonical" href="([^"]+)"', r.text)
            title = re.search(r"<title>([^<]*)</title>", r.text)
            desc = re.search(r'<meta name="description" content="([^"]*)"', r.text)
            out["pages"].append({"path": p, "status": r.status_code, "canonical": canon and canon.group(1),
                                 "title": title and title.group(1), "description": desc and desc.group(1)})
        except Exception as e:
            out["errors"].append(f"{p}: {e}")
    return out


# ---------------------------------------------------------------- the report

def pct(a, b) -> str:
    if not b:
        return "new" if a else "–"
    return f"{(a - b) / b * 100:+.0f}%"


def table(head: list[str], rows: list[list], limit: int = 15) -> str:
    if not rows:
        return "_none_\n"
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    lines += ["| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in rows[:limit]]
    return "\n".join(lines) + "\n"


def short(url: str) -> str:
    return url.replace(SITE, "") or "/"


def report(start: date, end: date, se: dict, vi: dict, he: dict) -> tuple[str, dict]:
    md = [f"# jharg.com, week of {start:%-d %b} to {end:%-d %b %Y}\n",
          "_The figures. The written-up \"what it means\" goes in the section at the end._\n"]
    line = {"week_end": end.isoformat()}

    md.append("## Search (Google Search Console)\n")
    if "skipped" in se:
        md.append(f"Left out: {se['skipped']}.\n")
    else:
        t, tp = (se.get("totals") or [{}])[0], (se.get("totals_prev") or [{}])[0]
        for k in ("clicks", "impressions"):
            line[f"search_{k}"] = t.get(k, 0)
        line["search_position"] = round(t.get("position", 0), 1)
        md.append(table(["", "this week", "last week", "change"], [
            ["Clicks (visits from Google)", t.get("clicks", 0), tp.get("clicks", 0), pct(t.get("clicks", 0), tp.get("clicks", 0))],
            ["Impressions (times shown in results)", t.get("impressions", 0), tp.get("impressions", 0), pct(t.get("impressions", 0), tp.get("impressions", 0))],
            ["Average position", f"{t.get('position', 0):.1f}", f"{tp.get('position', 0):.1f}", ""],
        ]))
        q = se.get("queries", [])
        md.append("\n### What people searched for\nBy times shown. Position 1–10 is the first page of results.\n")
        md.append(table(["search", "shown", "clicks", "position"],
                        [[r["query"], r["impressions"], r["clicks"], f"{r['position']:.1f}"] for r in q], 25))
        near = [r for r in q if 5 <= r["position"] <= 20 and r["impressions"] >= 5]
        md.append("\n### Nearly on page one\nShown often, at positions 5–20: Google thinks the site fits. A clearer page "
                  "title or section for these is the likeliest way to more visits.\n")
        md.append(table(["search", "shown", "position", "page"],
                        [[r["query"], r["impressions"], f"{r['position']:.1f}",
                          short(next((x["page"] for x in se.get("query_page", []) if x["query"] == r["query"]), ""))]
                         for r in sorted(near, key=lambda r: -r["impressions"])], 20))
        before = {r["query"] for r in se.get("queries_prev", [])}
        new = [r for r in q if r["query"] not in before]
        md.append(f"\n### New searches this week ({len(new)})\n")
        md.append(table(["search", "shown", "position"], [[r["query"], r["impressions"], f"{r['position']:.1f}"] for r in new], 15))
        md.append("\n### Pages Google showed most\n")
        md.append(table(["page", "shown", "clicks", "position"],
                        [[short(r["page"]), r["impressions"], r["clicks"], f"{r['position']:.1f}"] for r in se.get("pages", [])], 20))
        md.append("\n### Where searchers are\n")
        md.append(table(["country", "shown", "clicks"], [[r["country"].upper(), r["impressions"], r["clicks"]] for r in se.get("countries", [])], 10))
        md.append(table(["device", "shown", "clicks"], [[r["device"].lower(), r["impressions"], r["clicks"]] for r in se.get("devices", [])]))

        md.append("\n### Is Google indexing the site?\n")
        ins = se.get("inspected", [])
        idx = [i for i in ins if i.get("verdict") == "PASS"]
        sample = [i for i in ins if not i["key"]]
        line["indexed_sample"] = f"{sum(i.get('verdict') == 'PASS' for i in sample)}/{len(sample)}"
        md.append(f"{len(idx)} of the {len(ins)} pages asked about are in Google; of a random {len(sample)} from the "
                  f"sitemap, {line['indexed_sample']}.\n\n")
        md.append(table(["page", "state", "last crawled", "Google's choice of address"],
                        [[i["path"], i.get("coverageState"), (i.get("lastCrawlTime") or "never")[:10],
                          "" if not i.get("googleCanonical") or i.get("googleCanonical") == i.get("userCanonical")
                          else short(i["googleCanonical"])] for i in ins], 40))
        for sm in se.get("sitemaps", []):
            c = {x["type"]: x for x in sm.get("contents", [])}.get("web", {})
            md.append(f"\nSitemap {short(sm['path'])}: read by Google {(sm.get('lastDownloaded') or 'never')[:10]}, "
                      f"{c.get('submitted', '?')} addresses, {sm.get('errors', 0)} errors, {sm.get('warnings', 0)} warnings.\n")
        if se["errors"]:
            md.append("\nCalls that failed: " + "; ".join(se["errors"]) + "\n")

    md.append("\n## Visits (PostHog)\n")
    if "skipped" in vi:
        md.append(f"Left out: {vi['skipped']}.\n")
    else:
        days = vi.get("by_day", [])
        views, people, visits_ = (sum(d[i] for d in days) for i in (1, 2, 3))
        pv, pp, ps = (vi.get("totals_prev") or [[0, 0, 0]])[0]
        line.update(views=views, visitor_days=people, visits=visits_)
        md.append("A visitor is one person on one day: without cookies, nobody can be told apart from one day to the next.\n\n")
        md.append(table(["", "this week", "last week", "change"], [
            ["Page views", views, pv, pct(views, pv)], ["Visitors (summed by day)", people, pp, pct(people, pp)],
            ["Visits", visits_, ps, pct(visits_, ps)]]))
        md.append(table(["day", "views", "visitors", "visits"], [[d[0], d[1], d[2], d[3]] for d in days]))
        depth = vi.get("visit_depth", [])
        one = sum(n for k, n in depth if k == 1)
        md.append(f"\n{one} of {sum(n for _, n in depth)} visits saw one page only.\n")
        md.append("\n### Where visits start\n")
        md.append(table(["page", "visits"], vi.get("entries", []), 15))
        md.append("\n### Where visitors came from\n`$direct` is a typed address, a bookmark, or an app that hides where it sent them.\n\n")
        md.append(table(["site", "visits"], vi.get("referrers", []), 15))
        if vi.get("utm"):
            md.append(table(["utm_source", "campaign", "views"], vi["utm"]))
        md.append("\n### Most viewed pages\n")
        md.append(table(["page", "views", "visits"], vi.get("pages", []), 20))
        md.append("\n### What visitors did\nThe site's own events (`track()` in the app).\n\n")
        before = dict(vi.get("actions_prev", []))
        md.append(table(["action", "times", "in visits", "last week", "on pages"],
                        [[e, n, s, before.get(e, 0), ", ".join(p[:4])] for e, n, s, p in vi.get("actions", [])], 40))
        md.append("\n### Countries and devices\n")
        md.append(table(["country", "visits"], vi.get("countries", []), 10))
        md.append(table(["device", "visits"], vi.get("devices", [])))
        md.append("\n### Problems visitors hit\n")
        md.append("Errors:\n\n" + table(["type", "message", "page", "times"], vi.get("errors", []), 10))
        md.append("\nDead clicks (clicked something that looked clickable and wasn't):\n\n" + table(["page", "element", "times"], vi.get("dead_clicks", []), 10))
        md.append("\nRage clicks (clicked the same place again and again):\n\n" + table(["page", "element", "times"], vi.get("rage_clicks", []), 10))
        md.append("\n### Speed\nThe slowest quarter of loads. Good: largest paint under 2,500ms, response to a tap under 200ms, layout shift under 0.1.\n\n")
        md.append(table(["page", "loads", "largest paint ms", "tap response ms", "layout shift"],
                        [[p, n, round(l or 0), round(i or 0), f"{c or 0:.2f}"] for p, n, l, i, c in vi.get("speed", [])], 15))
        if vi["errors"]:
            md.append("\nQueries that failed: " + "; ".join(vi["errors"]) + "\n")

    md.append("\n## The live site\n")
    md.append(f"Sitemap: {he.get('sitemap_urls', '?')} addresses ({', '.join(f'{k} {v}' for k, v in he.get('sitemap_by_section', {}).items())}); "
              f"named in robots.txt: {'yes' if he.get('robots_names_sitemap') else 'NO'}.\n\n")
    md.append(table(["page", "status", "canonical ok", "title", "description"],
                    [[p["path"], p["status"], "yes" if p["canonical"] == SITE + p["path"] else f"NO ({p['canonical']})",
                      p["title"], (p["description"] or "MISSING")[:70]] for p in he.get("pages", [])], 20))
    if he["errors"]:
        md.append("\nChecks that failed: " + "; ".join(he["errors"]) + "\n")

    md.append("\n## What it means\n\n_To be written: see analytics/README.md._\n")
    return "\n".join(md), line


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--end", help="the week's last day (default: last Sunday)")
    args = ap.parse_args()
    today = date.today()
    end = date.fromisoformat(args.end) if args.end else today - timedelta(days=today.isoweekday() % 7 or 7)
    start = end - timedelta(days=6)

    he = health()
    se = search(start, end, he.get("sitemap_paths", []))
    vi = visits(start, end)
    he.pop("sitemap_paths", None)

    data = ROOT / "data" / end.isoformat()
    data.mkdir(parents=True, exist_ok=True)
    for name, doc in (("search", se), ("visits", vi), ("health", he)):
        (data / f"{name}.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False, default=str))
    md, line = report(start, end, se, vi, he)
    (ROOT / "reports").mkdir(exist_ok=True)
    out = ROOT / "reports" / f"{end.isoformat()}.md"
    out.write_text(md)

    hist = ROOT / "history.csv"
    rows = list(csv.DictReader(hist.open())) if hist.exists() else []
    rows = [r for r in rows if r["week_end"] != line["week_end"]] + [{k: str(v) for k, v in line.items()}]
    fields = sorted({k for r in rows for k in r}, key=lambda k: (k != "week_end", k))
    with hist.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(sorted(rows, key=lambda r: r["week_end"]))

    for src, doc in (("Search Console", se), ("PostHog", vi)):
        print(f"{src}: " + (f"left out ({doc['skipped']})" if "skipped" in doc else f"{len(doc['errors'])} failed calls"))
    print(f"report: {out.relative_to(ROOT.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
