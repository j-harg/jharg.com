import {useEffect, useState} from "react";

// Static JSON published alongside the site (public/). One fetch per URL per page load.
const cache = new Map<string, Promise<unknown>>();

export function fetchJson<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      return r.json();
    }).catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url) as Promise<T>;
}

export type Loadable<T> = {status: "loading"} | {status: "error"; error: Error} | {status: "ready"; data: T};

export function useJson<T>(url: string | null): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>({status: "loading"});
  useEffect(() => {
    if (!url) return;
    let live = true;
    setState({status: "loading"});
    fetchJson<T>(url).then(
      (data) => live && setState({status: "ready", data}),
      (error: Error) => live && setState({status: "error", error}),
    );
    return () => { live = false; };
  }, [url]);
  return state;
}
