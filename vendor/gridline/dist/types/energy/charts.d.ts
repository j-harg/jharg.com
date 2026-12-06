import type * as React from 'react';
import { type ColorToken } from '../core/util';
import { type Fuel } from './fuels';
export interface GenerationMixProps {
    data: {
        fuel: Fuel;
        value: number;
    }[];
    variant?: 'bar' | 'waffle';
    unit?: string;
    legend?: boolean;
    cells?: number;
    columns?: number;
    hexSize?: number;
    label?: string;
}
export interface MeritOrderProps {
    data: {
        fuel: Fuel;
        capacity: number;
        price: number;
        label?: string;
    }[];
    demand?: number;
    unit?: string;
    width?: number;
    height?: number;
}
export interface FrequencyGaugeProps {
    value: number;
    min?: number;
    max?: number;
    band?: [number, number];
}
export interface YieldStripProps {
    items: {
        fuel?: Fuel;
        icon?: string;
        color?: ColorToken;
        value: string;
        unit?: string;
        label: string;
    }[];
    label?: string;
}
export interface PathwayNode {
    id: string;
    label: string;
    year: number;
    status?: 'done' | 'active' | 'locked';
    requires?: string[];
    icon?: string;
    meta?: string;
}
export interface PathwayProps {
    nodes: PathwayNode[];
    columnWidth?: number;
    label?: string;
}
export declare function GenerationMix(p: GenerationMixProps): React.ReactElement;
export declare function MeritOrder(p: MeritOrderProps): React.ReactElement;
export declare function FrequencyGauge(p: FrequencyGaugeProps): React.ReactElement;
export declare function YieldStrip(p: YieldStripProps): React.ReactElement;
export declare function Pathway(p: PathwayProps): React.ReactElement;
