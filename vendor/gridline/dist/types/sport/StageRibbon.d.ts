import * as React from 'react';
import { type Terrain } from './terrain';
/** What the ribbon needs of a stage: its number (1 to n, a prologue being 1), its name if it has one, its terrain and route */
export interface RibbonStage {
    n: number;
    label: string | null;
    type: Terrain | null;
    from?: string | null;
    to?: string | null;
}
export interface StageRibbonProps {
    stages: RibbonStage[];
    label: string; /** the stage picked */
    current: number | null; /** how many stages have been raced */
    raced: number; /** stages later than this one are faded */
    after?: number; /** cells are links */
    href?: (n: number) => string; /** cells are buttons */
    onPick?: (n: number) => void; /** false: stages to come can't be picked */
    pickToCome?: boolean; /** each cell's tooltip */
    title?: (s: RibbonStage) => string;
}
/**
 * A stage race's stages as one row of cells coloured by terrain, numbered as raced. One component for every place that
 * lets you pick a stage, so they share the cell size, the gap between cells and the states:
 *   - current: ringed (the stage you're on, or a playhead's)
 *   - after: faded (later than the stage picked)
 *   - to come: outlined, no colour (not raced yet)
 * Before anything is raced every cell keeps its terrain colour (the route is the news); after, stages to come are
 * outlined. Cells are links (href), buttons (onPick), or with neither just the strip. On a narrow screen the cells
 * scroll sideways and the current one is kept in view.
 */
export declare function StageRibbon({ stages, label, current, raced, after, href, onPick, pickToCome, title }: StageRibbonProps): React.ReactElement;
