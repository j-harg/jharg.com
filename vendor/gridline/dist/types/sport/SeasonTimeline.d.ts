import * as React from 'react';
/** One mark on the timeline: a race (or a group of races drawn as one). start and end are ISO dates, both inclusive */
export interface TimelineItem<T = unknown> {
    start: string;
    end: string;
    /** the key of the row it sits on */
    row: string;
    /** a pill spans its days; a dot sits on the middle of them */
    shape: 'pill' | 'dot';
    /** any CSS colour: a token as var(--tier-classic) */
    colour: string;
    /** solid (the default), or hollow: a ring, or a pill's outline */
    hollow?: boolean;
    /** a dot a size up, for the races that matter most */
    big?: boolean;
    /** text inside a pill: the first of these that fits (so longest first, e.g. ["Giro", "G"]) */
    labels?: string[];
    /** the tooltip, lines split by \n */
    tip: string;
    /** what onPick gets back */
    data?: T;
}
export interface TimelineRow {
    key: string;
    label: string;
}
export interface SeasonTimelineProps<T = unknown> {
    items: TimelineItem<T>[];
    rows: TimelineRow[];
    lanes?: boolean; /** an ISO date, for the dashed rule */
    today?: string | null;
    todayColour?: string; /** the shortest a pill is drawn, in px */
    pillMin?: number; /** room for the row labels, in px: wide, narrow */
    labelWidth?: [number, number];
    onPick?: (data: T | undefined) => void;
    label: string;
    className?: string; /** the key and any notes, under the chart */
    children?: React.ReactNode;
}
/**
 * A season on one time axis: a row per group (series, gender), pills for races over several days and dots for one-day
 * races, each ringed in the card's colour. Hover a mark for its tooltip; with onPick, click to open it. On a touch
 * screen a tap shows the tooltip, and a second tap, on the mark or the tooltip, opens it.
 *
 * - `lanes`: races in a row that would overlap on screen go into lanes below each other, rows get a divider, and marks
 *   shrink on a phone so the busy weeks pack into fewer lanes. Without it, a row is one line and neighbours overlap
 *   (their rings keep them apart).
 * - `today` adds a dashed rule, labelled above the plot; the axis stretches to reach it. Pass null for a season that's
 *   over, or one that hasn't started, unless the wait should show.
 */
export declare function SeasonTimeline<T>(p: SeasonTimelineProps<T>): React.ReactElement | null;
