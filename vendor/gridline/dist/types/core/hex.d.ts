/** The six corners of a hex of the given width, centred on (cx, cy) */
export declare function hexPoints(cx0: number, cy0: number, w: number): [number, number][];
/** A hex as an SVG path */
export declare function hexPath(cx0: number, cy0: number, w: number): string;
/** Odd-row offset coordinates to the hex's centre: odd rows shift right by half a hex */
export declare function offsetToPixel(colI: number, row: number, w: number): [number, number];
