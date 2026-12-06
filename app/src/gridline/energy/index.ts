// Gridline energy: what electricity means on screen (fuels, carbon, prices, the GB region hex map), built on Gridline
// core. Vendored with it, from `gridline/energy` in the gridline repo (see ../README.md). Import energy pieces from here.
import {G} from "..";

export const {HexMap} = G;
/** The 14 GB regions (DNO areas), with their place on the hex map */
export const REGIONS = G.data.dnoRegions;
