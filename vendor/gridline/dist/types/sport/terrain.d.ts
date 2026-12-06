/** A stage's terrain, as race organisers class it */
export type Terrain = 'flat' | 'hilly' | 'medium-mountain' | 'mountain' | 'itt' | 'ttt';
/** Each terrain's name. Its colour is the token `terrain-<name>`, or the class `gs-t-<name>`, which sets --terrain */
export declare const TERRAIN_LABEL: Record<Terrain, string>;
/** A stage's number as raced: with a prologue, stage 1 is "P" and the rest count from 1 again. */
export declare function stageShort(n: number, prologue: boolean): string;
