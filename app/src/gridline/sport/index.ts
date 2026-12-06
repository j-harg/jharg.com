// Gridline sport: what sport means on screen (terrain, jerseys, medals, stages, highlights), built on Gridline core.
// Vendored with it, from `gridline/sport` in the gridline repo (see ../README.md). Import sport pieces from here.
import {G} from "..";

export const {HighlightLink, PlayIcon, Podium, SeasonTimeline, StageRibbon} = G;
export const {runtime, stageShort, terrainLabel: TERRAIN_LABEL, youtubeThumb, youtubeUrl} = G.sport;
export type {PodiumPlace, RibbonStage, Terrain, TimelineItem, TimelineRow} from "../../../../vendor/gridline/dist/gridline";
