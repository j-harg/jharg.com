export type Fuel = 'wind' | 'solar' | 'hydro' | 'nuclear' | 'gas' | 'coal' | 'oil' | 'biomass' | 'storage' | 'interconnector' | 'other';
/** Icon geometry: [tag, ...attributes] per element, on a 24×24 grid */
export type IconEl = (string | number)[];
/** The fuel icons (and demand), drawn on the same 24px grid as the interface icons */
export declare const FUEL_ICONS: Record<string, IconEl[]>;
/** Canonical fuel order: stacks, legends and tables follow it. */
export declare const FUELS: Fuel[];
export declare const FUEL_LABEL: Record<Fuel, string>;
