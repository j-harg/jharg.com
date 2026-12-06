import { type IconEl } from '../core/icons';
import type { LegendItem } from '../core/charts';
export type Fuel = 'wind' | 'solar' | 'hydro' | 'nuclear' | 'gas' | 'coal' | 'oil' | 'biomass' | 'storage' | 'interconnector' | 'other';
/** The fuel icons (and demand), drawn on the same 24px grid as the interface icons */
export declare const FUEL_ICONS: Record<string, IconEl[]>;
/** Canonical fuel order: stacks, legends and tables follow it. */
export declare const FUELS: Fuel[];
export declare const FUEL_LABEL: Record<Fuel, string>;
/** A fuel as a Legend item, with its label and colour; add a value, or anything else a legend item takes */
export declare function fuelItem(fuel: Fuel, item?: Partial<LegendItem>): LegendItem;
