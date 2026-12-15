import type {RiderRow} from "./types";

const TEAM = new Set(["Team time trial", "Team relay"]);

export interface Wins { day: number; stage: number; overall: number; total: number }

/** Elite wins in three parts. Team events aren't a rider's win; jerseys aren't wins. */
export function wins(rows: RiderRow[]): Wins {
  let day = 0, stage = 0, overall = 0;
  for (const r of rows) {
    if (r.level !== "elite") continue;
    if (r.rank === 1 && !TEAM.has(r.event ?? "")) {
      if (r.kind === "stages" || r.event === "Stage race") overall++; else day++;
    }
    stage += r.stages?.filter((s) => s.rank === 1 && !s.team).length ?? 0;
  }
  return {day, stage, overall, total: day + stage + overall};
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "5 one-day, 2 stages" */
export const winsSplit = (w: Wins) => [w.day && `${w.day} one-day`, w.stage && plural(w.stage, "stage", "stages"), w.overall && `${w.overall} overall`]
  .filter(Boolean).join(", ");

/** "7 wins: 5 one-day, 2 stages"; just "4 one-day wins" when they're all of a kind */
export const winsLine = (w: Wins) => {
  const word = w.total === 1 ? "win" : "wins", kind = {[w.day]: "one-day", [w.stage]: "stage", [w.overall]: "overall"}[w.total];
  return kind ? `${w.total} ${kind} ${word}` : `${w.total} ${word}: ${winsSplit(w)}`;
};

export interface Honour { label: string; level: number; n: number; years: string }

/** The wins that have a name, the biggest kind first: "World champion, cyclocross", 8 times, with the years. */
export function honours(rows: RiderRow[], elite: boolean): Honour[] {
  const by = new Map<string, {label: string; level: number; years: number[]}>();
  const add = (label: string, level: number, year: number, n: number) => {
    const h = by.get(label) ?? {label, level, years: []};
    for (let i = 0; i < n; i++) h.years.push(year);
    by.set(label, h);
  };
  for (const r of rows) {
    if ((r.level === "elite") !== elite) continue;
    const year = Number((r.end ?? r.date).slice(0, 4)), who = elite ? "" : r.level === "u23" ? " (under-23)" : " (junior)";
    if (r.honour) add(r.honour[1] + who, r.honour[0], year, 1);
    if (r.stage_honour) add(r.stage_honour[1], r.stage_honour[0], year, r.stage_honour[2]);
  }
  return [...by.values()].map(({label, level, years}) => {
    const all = [...new Set(years)].sort();
    return {label, level, n: years.length, years: all.length > 8 ? `${all[0]}–${all[all.length - 1]}` : all.join(", ")};
  }).sort((a, b) => a.level - b.level || b.n - a.n || a.label.localeCompare(b.label));
}

/** Their best elite place, and the latest race they did it in; a stage counts. */
export function best(rows: RiderRow[]): {rank: number; name: string; year: number; times: number} | null {
  const all = rows.filter((r) => r.level === "elite" && !TEAM.has(r.event ?? "")).flatMap((r) => {
    const year = Number((r.end ?? r.date).slice(0, 4));
    return [...(r.rank != null ? [{rank: r.rank, name: r.name, year}] : []),
      ...(r.stages ?? []).filter((s) => s.rank != null && !s.team).map((s) => ({rank: s.rank!, name: `${r.name}, ${s.label.toLowerCase()}`, year}))];
  });
  if (!all.length) return null;
  const rank = Math.min(...all.map((x) => x.rank)), at = all.filter((x) => x.rank === rank);
  return {...at[0], times: at.length};
}
