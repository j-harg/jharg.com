import {useSearchParams} from "react-router";

/**
 * The page-wide region, kept in the URL (?region=EELC) so a view can be shared.
 * Regions are DNO BSC ids, so the same link works on every energy page that has one.
 */
export function useRegion(valid: ReadonlyMap<string, unknown>, fallback: string) {
  const [params, setParams] = useSearchParams();
  const q = params.get("region")?.toUpperCase();
  const region = q && valid.has(q) ? q : fallback;
  const setRegion = (id: string) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (id === fallback) next.delete("region"); else next.set("region", id);
    return next;
  }, {replace: true, preventScrollReset: true});
  return [region, setRegion] as const;
}
