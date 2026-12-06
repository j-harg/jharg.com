// Gridline energy: what electricity means on screen (fuels, carbon, prices, the GB region hex map).
// These still ship inside the vendored Gridline core today; energy sections import them from here so that when they
// move to `gridline/energy` in the gridline repo, only this file changes (see ../README.md).
import {G} from "..";

export const {HexMap} = G;
