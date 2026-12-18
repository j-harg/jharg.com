import type {ReactNode} from "react";
import {Link} from "react-router";
import {useJson} from "./useJson";

/** public/riders/data/links.json (riders/pipeline/riderpipe/everyone.py): who has a page at /riders/. Anyone who is or
 * may be under 18 isn't in it, so their name stays plain text: never link a name any other way. */
interface Links {
  /** cx id -> its page's id, or what to add to the cx id to get it ("-1997", or nothing) */
  cx: Record<string, string>;
  /** road id -> page id, for those whose road page is now here under another id */
  road: Record<string, string>;
  /** road ids whose page is now here under the same id: everyone in the road results but those who may be under 18 */
  road_same: string[];
  /** names two people in the cx results have */
  shared: string[];
}

// as rider_id in cx/pipeline/cxpipe/derived.py
const slug = (s: string) => s.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

let byName: {of: Links; ids: Map<string, string>} | null = null;
/** name alone -> cx id; not for a name two people have */
function idByName(links: Links, name: string) {
  if (byName?.of !== links) {
    const shared = new Set(links.shared), ids = new Map<string, string>();
    for (const id of Object.keys(links.cx)) {
      const n = id.slice(0, id.lastIndexOf("-"));
      if (!shared.has(n)) ids.set(n, id);
    }
    byName = {of: links, ids};
  }
  return byName.ids.get(slug(name));
}

function cxPath(links: Links, id: string | undefined) {
  const page = id === undefined ? undefined : links.cx[id];
  return page === undefined ? null : `/riders/${page === "" || page.startsWith("-") ? id + page : page}/`;
}

function useLinks(): Links | null {
  const res = useJson<Links>("/riders/data/links.json");
  return res.status === "ready" ? res.data : null;
}

/** A rider in the cyclocross results: their name, linked to their page if they have one. Without a nation (a race's
 * winner has only a name) it's linked only when nobody else in the results has that name. */
export function CxRider({name, nation, className, children}: {name: string; nation?: string; className?: string; children?: ReactNode}) {
  const links = useLinks();
  const to = links && cxPath(links, nation ? slug(`${name} ${nation}`) : idByName(links, name));
  return to ? <Link to={to} className={className}>{children ?? name}</Link> : <>{children ?? name}</>;
}

/** Where a road rider's page has moved to (/riders/): undefined until that's known, null if it hasn't */
export function useMovedRider(roadId: string | undefined): string | null | undefined {
  const res = useJson<Links>("/riders/data/links.json");
  if (res.status === "loading") return undefined;
  if (res.status !== "ready" || !roadId) return null;
  const page = res.data.road[roadId] ?? (res.data.road_same.includes(roadId) ? roadId : undefined);
  return page ? `/riders/${page}/` : null;
}
