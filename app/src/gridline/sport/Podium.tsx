import type {ReactNode} from "react";
import {Card} from "..";

/** One place on a podium: a rank of 1–3, the name (text or a link) and a line under it (team or nation, time or gap) */
export interface PodiumPlace { rank: number; name: ReactNode; detail: ReactNode }

const ORDINAL = ["", "1st", "2nd", "3rd"];

/** The first three, as cards with a medal-coloured top edge. Places are given in order; a tie may repeat a rank. */
export function Podium({places, label, className}: {places: PodiumPlace[]; label?: string; className?: string}) {
  if (!places.length) return null;
  return <ol className={`gs-podium${className ? ` ${className}` : ""}`} aria-label={label ?? "Podium"}>
    {places.map((p, i) => <li key={i}>
      <Card className={`gs-podium-step gs-medal-${p.rank}`}>
        <div className="overline muted">{ORDINAL[p.rank] ?? `${p.rank}th`}</div>
        <div className="heading-4">{p.name}</div>
        <div className="caption muted">{p.detail}</div>
      </Card>
    </li>)}
  </ol>;
}
