import * as React from 'react';
/** One place on a podium: a rank of 1–3, the name (text or a link) and a line under it (team or nation, time or gap) */
export interface PodiumPlace {
    rank: number;
    name: React.ReactNode;
    detail: React.ReactNode;
}
export interface PodiumProps {
    places: PodiumPlace[];
    label?: string;
    className?: string;
}
/** The first three, as cards with a medal-coloured top edge. Places are given in order; a tie may repeat a rank. */
export declare function Podium({ places, label, className }: PodiumProps): React.ReactElement | null;
