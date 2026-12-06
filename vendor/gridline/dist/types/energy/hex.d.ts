import type * as React from 'react';
import { type ColorToken } from '../core/util';
import { type ScaleName } from './scales';
export interface HexTileProps {
    size?: number;
    fill?: ColorToken;
    scale?: ScaleName;
    value?: number;
    label?: string;
    icon?: string;
    unit?: string;
    digits?: number;
    selected?: boolean;
}
/** Odd-row offset coordinates: odd rows shift right by half a hex. */
export interface HexCell {
    id: string;
    col: number;
    row: number;
    label?: string;
    name?: string;
    value?: number;
    fill?: ColorToken;
}
export interface HexMapProps {
    cells?: HexCell[];
    scale?: ScaleName;
    scaleOptions?: {
        avg?: number;
    };
    size?: number;
    unit?: string;
    selected?: string;
    defaultSelected?: string;
    onSelect?: (cell: HexCell) => void;
    showValues?: boolean;
    label?: string;
}
export declare function HexTile(p: HexTileProps): React.ReactElement;
export declare const DNO: {
    id: string;
    mpan: number;
    code: string;
    name: string;
    col: number;
    row: number;
}[];
export declare const DEMO_CARBON: Record<string, number>;
export declare function dnoCells(values?: Record<string, number>): HexCell[];
export declare function HexMap(p: HexMapProps): React.ReactElement;
