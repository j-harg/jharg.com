import * as React from 'react';
/** React.createElement, loosely typed: component props are typed at each component's signature instead. */
export declare const h: (type: any, props?: any, ...children: any[]) => React.ReactElement;
export declare const Frag: React.ExoticComponent<{
    children?: React.ReactNode | undefined;
}>;
export declare const useState: typeof React.useState, useEffect: typeof React.useEffect, useRef: typeof React.useRef;
/** A colour token name from tokens.json (e.g. "current", "category-1", or a domain's "fuel-wind"), or a raw CSS colour. */
export type ColorToken = string;
export type Tone = 'neutral' | 'current' | 'positive' | 'caution' | 'critical' | 'info' | 'live';
export type Opt = string | {
    value: string;
    label: string;
    disabled?: boolean;
};
/** Class names, falsy ones dropped */
export declare function cx(...names: unknown[]): string;
/** A token name as var(--name); a raw colour as it is; muted ink for none */
export declare function col(c?: ColorToken | null | false): string;
/** An id stable for the component's life: prefix-1, prefix-2, … */
export declare function useId(prefix?: string): string;
/**
 * For a row that scrolls sideways when it's too wide. Keeps its data-more at the sides with more to see (start, end or
 * both; none when it all fits), which core.css fades out, and brings the chosen item into view when `chosen` changes.
 */
export declare function useOverflow<T extends HTMLElement>(chosen?: unknown): React.RefObject<T>;
/** A number in en-GB style: 1,234.5; "–" for none */
export declare function fmt(v: number | null | undefined, d?: number | null): string;
/** Settlement period 1–48 to its start time: 17 -> "08:00" */
export declare function spTime(sp: number): string;
