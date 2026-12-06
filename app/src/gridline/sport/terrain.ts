/** A stage's terrain, as the organisers class it (and Wikipedia's stage tables record it). */
export type Terrain = "flat" | "hilly" | "medium-mountain" | "mountain" | "itt" | "ttt";

export const TERRAIN_LABEL: Record<Terrain, string> = {
  flat: "Flat", hilly: "Hilly", "medium-mountain": "Medium mountain", mountain: "Mountain",
  itt: "Time trial", ttt: "Team time trial",
};

/** A stage's number as raced: with a prologue, stage 1 is "P" and the rest count from 1 again. */
export const stageShort = (n: number, prologue: boolean) => (prologue ? (n === 1 ? "P" : String(n - 1)) : String(n));
