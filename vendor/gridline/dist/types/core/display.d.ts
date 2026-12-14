import * as React from 'react';
import { type ColorToken, type Tone } from './util';
import type { StackSlot } from './stacktable';
export interface DeltaProps {
    value: number;
    unit?: string;
    goodWhen?: 'up' | 'down';
    digits?: number;
}
/** A number inside running text, set in Martian Mono at 0.9em. */
export interface NumProps {
    value: number | string;
    unit?: string;
    prefix?: string;
    digits?: number;
    signed?: boolean;
    strong?: boolean;
    children?: React.ReactNode;
}
export interface BadgeProps {
    tone?: Tone;
    icon?: string;
    children?: React.ReactNode;
}
export interface CardProps {
    title?: React.ReactNode;
    eyebrow?: string;
    subtitle?: string;
    actions?: React.ReactNode;
    footer?: React.ReactNode;
    floating?: boolean;
    dense?: boolean;
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
}
export interface StatProps {
    label: string;
    value: string;
    unit?: string;
    delta?: number;
    deltaUnit?: string;
    deltaDigits?: number;
    goodWhen?: 'up' | 'down';
    meta?: string;
    trend?: number[];
    trendColor?: ColorToken;
    size?: 'sm';
}
/** `at`: the cell's place on a phone (see StackTable). Give every column one and the rows stack there instead of scrolling. */
export interface DataTableColumn<R = any> {
    key: string;
    label: string;
    numeric?: boolean;
    at?: StackSlot;
    format?: (v: any, row: R) => React.ReactNode;
    render?: (v: any, row: R) => React.ReactNode;
}
export interface DataTableProps<R = any> {
    columns: DataTableColumn<R>[];
    rows: R[];
    rowKey?: string;
    selected?: string | number;
    dense?: boolean;
    caption?: string;
    maxHeight?: number;
}
export interface TooltipProps {
    content: React.ReactNode;
    open?: boolean;
    children: React.ReactNode;
}
export interface CalloutProps {
    tone?: 'info' | 'positive' | 'caution' | 'critical';
    title?: string;
    action?: React.ReactNode;
    children?: React.ReactNode;
}
export interface ProgressBarProps {
    label: string;
    value: number;
    max?: number;
    target?: number;
    valueText?: string;
    color?: ColorToken;
    help?: string;
}
export interface TabsProps {
    tabs: {
        value: string;
        label: string;
        icon?: string;
        count?: number;
    }[];
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
    label?: string;
}
export declare function Num(p: NumProps): React.ReactElement;
export declare function Badge(p: BadgeProps): React.ReactElement;
export declare function Card(p: CardProps): React.ReactElement;
export declare function Delta(p: DeltaProps): React.ReactElement;
export declare function Stat(p: StatProps): React.ReactElement;
export declare function DataTable<R>(p: DataTableProps<R>): React.ReactElement;
export declare function Tooltip(p: TooltipProps): React.ReactElement;
export declare const TONE_ICON: Record<string, string>;
export declare function Callout(p: CalloutProps): React.ReactElement;
export declare function ProgressBar(p: ProgressBarProps): React.ReactElement;
export declare function Tabs(p: TabsProps): React.ReactElement;
