import type * as React from 'react';
import { type ColorToken } from './util';
import { type Fuel } from '../energy/fuels';
import { type ScaleName } from '../energy/scales';
export interface LegendItem {
    fuel?: Fuel;
    label?: string;
    color?: ColorToken;
    shape?: 'hex' | 'line';
    dashed?: boolean;
    value?: React.ReactNode;
}
export interface LegendProps {
    items: LegendItem[];
    label?: string;
}
export interface ScaleLegendProps {
    scale?: ScaleName;
    label?: string;
}
export interface Series {
    name: string;
    values: number[];
    color?: ColorToken;
    fuel?: Fuel;
    forecastFrom?: number;
    emphasis?: boolean;
    muted?: boolean;
}
export interface TimeSeriesProps {
    series: Series[];
    kind?: 'line' | 'area' | 'step' | 'stacked';
    unit?: string;
    now?: number;
    band?: [number, number];
    yMin?: number;
    yMax?: number;
    xLabels?: string[];
    width?: number;
    height?: number;
    legend?: boolean;
    label?: string;
}
export interface SparklineProps {
    values: number[];
    color?: ColorToken;
    width?: number;
    height?: number;
    label?: string;
}
export declare function Legend(p: LegendProps): React.ReactElement;
export declare function ScaleLegend(p: ScaleLegendProps): React.ReactElement;
export declare function TimeSeries(p: TimeSeriesProps): React.ReactElement;
export declare function Sparkline(p: SparklineProps): React.ReactElement;
