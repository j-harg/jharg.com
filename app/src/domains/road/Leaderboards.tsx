import {useState} from "react";
import {SegmentedControl} from "../../gridline";
import {track} from "../../lib/analytics";
import {riderPath} from "./data";
import type {Gender, RoadRiders, SeasonRace} from "./types";

type Board = "wins" | "stages" | "days" | "teams";
const BOARDS: {value: Board; label: string}[] = [
  {value: "wins", label: "Race wins"}, {value: "stages", label: "Stage wins"},
  {value: "days", label: "Days in the lead"}, {value: "teams", label: "Teams"},
];
const NOTE: Record<Board, string> = {
  wins: "One-day races and stage races overall.",
  stages: "Stages of stage races; team time trials aren't counted.",
  days: "Stages after which a rider led a stage race overall.",
  teams: "Race wins and stage wins by the team's riders. Championships aren't counted (riders ride for their country).",
};
const TOP = 10;

interface Line { key: string; name: string; href?: string; n: number; detail: string }

/** "Tour de France (3), Paris–Nice" from per-race counts */
const list = (m: Map<string, number>, show = true) =>
  [...m].map(([race, n]) => (show && n > 1 ? `${race} (${n})` : race)).join(", ");

function lines(data: RoadRiders, keep: (r: SeasonRace) => boolean, board: Board, gender: Gender): Line[] {
  const out: Line[] = [];
  if (board === "teams") {
    const teams = new Map<number, {wins: number; stages: number}>();
    for (const r of data.riders) {
      if (r.gender !== gender) continue;
      for (const x of r.results) {
        if (x.team == null || !keep(data.races[x.race])) continue;
        const t = teams.get(x.team) ?? {wins: 0, stages: 0};
        if (x.rank === 1) t.wins++;
        t.stages += x.stage_wins?.length ?? 0;
        teams.set(x.team, t);
      }
    }
    for (const [i, t] of teams) {
      if (t.wins + t.stages) out.push({key: String(i), name: data.teams[i], n: t.wins + t.stages,
        detail: [t.wins && `${t.wins} race${t.wins > 1 ? "s" : ""}`, t.stages && `${t.stages} stage${t.stages > 1 ? "s" : ""}`].filter(Boolean).join(", ")});
    }
  } else {
    for (const r of data.riders) {
      if (r.gender !== gender) continue;
      const by = new Map<string, number>();
      let n = 0;
      for (const x of r.results) {
        const race = data.races[x.race];
        if (!keep(race)) continue;
        const k = board === "wins" ? (x.rank === 1 ? 1 : 0) : board === "stages" ? x.stage_wins?.length ?? 0 : x.led?.gc ?? 0;
        if (k) { by.set(race.name, k); n += k; }
      }
      if (n) out.push({key: r.id, name: r.name, href: riderPath(r.id), n, detail: list(by, board === "stages")});
    }
  }
  return out.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, TOP);
}

/** The season's tables, per gender: most race wins, stage wins, days leading a stage race, and by team. */
export function Leaderboards({data, keep, genders}: {data: RoadRiders; keep: (r: SeasonRace) => boolean; genders: Gender[]}) {
  const [board, setBoard] = useState<Board>("wins");
  const cols = genders.map((g) => ({g, rows: lines(data, keep, board, g)})).filter((c) => c.rows.length);

  return <section className="road-section">
    <h2 className="heading-2">The season's best</h2>
    <div className="road-control"><SegmentedControl label="Table" value={board} onChange={(v) => { setBoard(v as Board); track("road_leaderboard_switched", {board: v}); }} options={BOARDS} /></div>
    <p className="caption muted road-board-note">{NOTE[board]}</p>
    {cols.length === 0 ? <p className="body muted">Nothing to count in these races.</p> : <div className="road-wins">
      {cols.map(({g, rows}) => <div key={g}>
        {genders.length > 1 && <div className="overline muted">{g === "men" ? "Men" : "Women"}</div>}
        <ol className="road-wins-list">
          {rows.map((l) => <li key={l.key}>
            <span className="road-wins-n gl-n">{l.n}</span>
            <div>{l.href ? <a href={l.href} className="label">{l.name}</a> : <span className="label">{l.name}</span>}
              <div className="caption muted">{l.detail}</div></div>
          </li>)}
        </ol>
      </div>)}
    </div>}
  </section>;
}
