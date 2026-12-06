import type * as React from 'react';
import { type ColorToken } from './util';
/** Icon geometry: [tag, ...attributes] per element, on a 24×24 grid */
export type IconEl = (string | number)[];
/** Every icon Icon can draw, by name: the interface set, plus what a domain has added with addIcons */
export declare const IC: Record<string, IconEl[]>;
/** Adds icons to the set, so every component with an icon prop can draw them. Importing `gridline/energy` adds the fuels. */
export declare function addIcons(icons: Record<string, IconEl[]>): void;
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
