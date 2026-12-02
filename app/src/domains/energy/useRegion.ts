import {useLocation, useSearchParams} from "react-router";
import {track} from "../../lib/analytics";

/** Where a region was picked from, for analytics. */
export type PickedVia = "picker" | "compare" | "chart";

/**
 * The page-wide region, kept in the URL (?region=EELC) so a view can be shared.
 * Regions are DNO BSC ids, so the same link works on every energy page that has one.
 */
export function useRegion(valid: ReadonlyMap<string, unknown>, fallback: string) {
  const [params, setParams] = useSearchParams();
  const {pathname} = useLocation();
  const q = params.get("region")?.toUpperCase();
  const region = q && valid.has(q) ? q : fallback;
  const setRegion = (id: string, via: PickedVia) => {
    if (id !== region) track("region_selected", {page: pathname.split("/")[2], region: id, via});
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (id === fallback) next.delete("region"); else next.set("region", id);
      return next;
    }, {replace: true, preventScrollReset: true});
  };
  /** An onSelect/onChange handler that records where the pick came from. */
  const pickFrom = (via: PickedVia) => (id: string) => setRegion(id, via);
  return [region, pickFrom] as const;
}
