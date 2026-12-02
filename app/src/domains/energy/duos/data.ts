// DUoS data from ../uk-pricing-model (publish/duos/build_data.py → src/data/). Bundled at build time.
import duosJson from "@energy-data/duos.json";
import bandsJson from "@energy-data/bands.json";
import {G} from "../../../gridline";

export type Band = "red" | "amber" | "green";
export const BANDS: Band[] = ["red", "amber", "green"];

export interface DuosRecord {
  bsc_id: string;
  gsp_letter: string; // "_A" … "_P": GSP group, = Gridline's DNO region id without the underscore
  dno_name: string;
  effective_from: string;
  year_label: string; // "2026/27": charging year, April to March
  red_p_kwh: number; amber_p_kwh: number; green_p_kwh: number;
  standing_p_day: number;
  red_fraction: number; amber_fraction: number; green_fraction: number;
}

export interface BandWindow { band: Band; start_min: number; end_min: number }
type BandTable = Record<string, {weekday: BandWindow[]; weekend: BandWindow[]}>;

export const RECORDS = duosJson as DuosRecord[];
export const WINDOWS = bandsJson as BandTable;

export const YEARS = [...new Set(RECORDS.map((d) => d.year_label))].sort();

/** `area` is the region's everyday name ("Eastern", "London"); `name` is the network operator. */
export interface Dno { id: string; name: string; short: string; area: string; region: string; code: string }
const REGION = new Map(G.data.dnoRegions.map((r) => [r.id, r]));
export const DNOS: Dno[] = [...new Map(RECORDS.map((d) => [d.bsc_id, d])).values()]
  .map((d) => {
    const region = d.gsp_letter.replace("_", "");
    const r = REGION.get(region);
    return {id: d.bsc_id, name: d.dno_name, short: shortName(d.dno_name), area: r?.name ?? shortName(d.dno_name), region, code: r?.code ?? d.bsc_id};
  })
  .sort((a, b) => a.area.localeCompare(b.area));
export const DNO_BY_ID = new Map(DNOS.map((d) => [d.id, d]));
export const DEFAULT_DNO = "EELC";

/** "Eastern Power Networks (UKPN)" → "Eastern Power Networks" */
export function shortName(name: string) {
  return name.replace(/\s*\([^)]+\)\s*$/, "").trim();
}

const byKey = new Map(RECORDS.map((d) => [`${d.bsc_id}|${d.year_label}`, d]));
export const record = (dno: string, year: string) => byKey.get(`${dno}|${year}`);
export const yearsFor = (dno: string) => YEARS.filter((y) => byKey.has(`${dno}|${y}`));

/** The charging year in force today (they run 1 April to 31 March). */
export function currentYear(today = new Date()) {
  const y = today.getFullYear() - (today.getMonth() < 3 ? 1 : 0);
  const label = `${y}/${String(y + 1).slice(2)}`;
  return YEARS.includes(label) ? label : YEARS.at(-1)!;
}

/** Years and regions with no data, for the notes. */
export const GAPS = DNOS.map((d) => ({dno: d, missing: YEARS.filter((y) => !record(d.id, y))})).filter((g) => g.missing.length);

export type Split = Record<Band, number>;
/** Round-number approximation of the national D0018 PC1 average, used to compare regions like for like. */
export const STANDARD_SPLIT: Split = {red: 0.15, amber: 0.45, green: 0.40};

export interface Costs { red: number; amber: number; green: number; standing: number; total: number }

/** Annual DUoS cost (£) for `kwh` a year with consumption split across the bands by `split`. */
export function annualCost(r: DuosRecord, kwh: number, split: Split): Costs {
  const red = split.red * kwh * r.red_p_kwh / 100;
  const amber = split.amber * kwh * r.amber_p_kwh / 100;
  const green = split.green * kwh * r.green_p_kwh / 100;
  const standing = r.standing_p_day * 365 / 100;
  return {red, amber, green, standing, total: red + amber + green + standing};
}

export const rate = (r: DuosRecord, b: Band) => r[`${b}_p_kwh`];

/** Band colours: Gridline status tokens, always shown with the band's name. */
export const BAND_TOKEN: Record<Band, string> = {red: "critical", amber: "caution", green: "positive"};
export const BAND_LABEL: Record<Band, string> = {red: "Red (peak)", amber: "Amber (shoulder)", green: "Green (off-peak)"};
export const STANDING_TOKEN = "line-strong";
export const cssVar = (token: string) => `var(--${token})`;

export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
