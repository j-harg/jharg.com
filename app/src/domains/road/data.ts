import {useEffect, useState} from "react";
import {fetchJson, useJson} from "../../lib/useJson";
import type {Edition, Kind, RiderFile, RoadRiders, RoadSeason, RoadSeasonIndex, RoadVideos, Stage, StandingRow} from "./types";

export const editionUrl = (race: string, year: string | number) =>
  `/road/data/editions/${year}/${encodeURIComponent(race)}.json`;
export const editionPath = (race: string, year: string | number, stage?: number) =>
  `/road/races/${race}/${year}/${stage ? `stage-${stage}` : ""}`;

/** /road/races/<race>/: every edition of a race */
export const racePath = (race: string) => `/road/races/${race}/`;

export function useRoadSeasons() {
  const s = useJson<RoadSeasonIndex>("/road/data/seasons.json");
  return s.status === "ready" ? s.data : null;
}

/** The season /road/ opens on: the newest with any results (a season that hasn't started waits for its first race) */
export const currentSeason = (index: RoadSeasonIndex) => (index.seasons.find((s) => s.raced > 0) ?? index.seasons[0])?.year;

/** Days from today to `iso` (0 today, negative once it's past) */
export const daysUntil = (iso: string) => {
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - today) / 864e5);
};

export function useRoadSeason(year: string | number | null) {
  return useJson<RoadSeason>(year ? `/road/data/seasons/${year}.json` : null);
}

export function useEdition(race?: string, year?: string) {
  return useJson<Edition>(race && year ? editionUrl(race, year) : null);
}

/** The standings table as it stood after stage `n`: that stage's, or the latest one before it (a team time
 * trial has no points table, so the points standings carry over from the stage before, if any). */
export function standingAt(stages: Stage[], kind: Kind, n: number): {rows: StandingRow[]; stage: Stage} | null {
  for (let i = Math.min(n, stages.length) - 1; i >= 0; i--) {
    const rows = stages[i].standings?.[kind];
    if (rows?.length) return {rows, stage: stages[i]};
  }
  return null;
}

export const leaderAt = (stages: Stage[], kind: Kind, n: number) => {
  const s = standingAt(stages, kind, n);
  return s && s.rows[0]?.[1] === 1 ? s.rows[0][0] : null;
};

export const riderPath = (id: string) => `/road/riders/${id}/`;

/** A season's highlights (public/road/data/videos/<year>.json); a season without the file has none */
export function useRoadVideos(year: string | number | null) {
  const v = useJson<RoadVideos>(year ? `/road/data/videos/${year}.json` : null);
  return v.status === "ready" ? v.data : null;
}
export const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const videoThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

export function useRoadRiders(year: string | number | null) {
  return useJson<RoadRiders>(year ? `/road/data/riders/${year}.json` : null);
}

/** One rider's seasons together (public/road/data/rider/<id>.json) */
export function useRoadRider(id?: string) {
  return useJson<RiderFile>(id ? `/road/data/rider/${encodeURIComponent(id)}.json` : null);
}

/** Every season's file, newest first: the race pages put a race's editions side by side. */
export function useAllRoadSeasons(): RoadSeason[] | null | "error" {
  const index = useRoadSeasons();
  const [all, setAll] = useState<RoadSeason[] | null | "error">(null);
  useEffect(() => {
    if (!index) return;
    let live = true;
    Promise.all(index.seasons.map((s) => fetchJson<RoadSeason>(`/road/data/seasons/${s.year}.json`)))
      .then((d) => live && setAll(d), () => live && setAll("error"));
    return () => { live = false; };
  }, [index]);
  return all;
}

/** A race's editions across the seasons, newest first, each with its year */
export const editionsOf = (all: RoadSeason[], race: string) =>
  all.flatMap((s) => s.editions.filter((e) => e.race === race).map((e) => ({...e, year: s.year})));
