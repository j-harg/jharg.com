import type * as React from 'react';
import { type ColorToken } from './util';
import { type IconEl } from '../energy/fuels';
/** Every icon, fuels first (the order the docs list them in) */
export declare const IC: Record<string, IconEl[]>;
/** An icon's elements, for drawing inside another SVG */
export declare function iconEls(name: string): React.ReactElement<any, string | React.JSXElementConstructor<any>>[];
export interface IconProps {
    name: string;
    size?: 16 | 20 | 24 | number;
    color?: ColorToken;
    label?: string;
    className?: string;
}
export declare function Icon(p: IconProps): React.ReactElement;
