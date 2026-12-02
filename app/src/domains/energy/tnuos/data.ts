// TNUoS data from ../uk-pricing-model (publish/duos/build_data.py → src/data/). Bundled at build time.
import nhhCsv from "@energy-data/tnuos_nhh_locational.csv?raw";
import tdrCsv from "@energy-data/tnuos_tdr.csv?raw";
import zoneCsv from "@energy-data/dno_tnuos_zone.csv?raw";
import {G} from "../../../gridline";

/** These files have no quoted fields, so a plain split is enough. */
function parseCsv<T = Record<string, string>>(text: string): T[] {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], v])) as T);
}

/** Line loss factor: the locational rate is charged on demand at the grid supply point, so meter readings are grossed up. */
export const LLF = 1.08;
/** The evening peak the locational rate applies to. */
export const PEAK_WINDOW = "4pm to 7pm on weekdays";
/** What the trend chart and the summary assume, unless you change it in the calculator. */
export const TYPICAL = {kwh: 2700, peak: 0.15};

/** NESO's financial years are named by the year they end in: 2027 is April 2026 to March 2027, "2026/27". */
export const yearLabel = (fy: number) => `${fy - 1}/${String(fy).slice(2)}`;

export type Status = "final" | "draft" | "forecast";
export const STATUS_LABEL: Record<Status, string> = {final: "Final", draft: "Draft", forecast: "Forecast"};

interface Pub { publication: string; published_date: string }
/** NESO publishes forecasts, then a draft, then the final tariffs. Use the final if there is one, else the latest draft, else the latest forecast. */
function pickBest<T extends Pub>(pubs: T[]): {row: T; status: Status} {
  const latest = (kind: string) => pubs.filter((p) => p.publication === kind).sort((a, b) => b.published_date.localeCompare(a.published_date))[0];
  const final = latest("Final"), draft = latest("Draft"), forecast = latest("Forecast");
  if (final) return {row: final, status: "final"};
  if (draft) return {row: draft, status: "draft"};
  return {row: forecast, status: "forecast"};
}
function groupBy<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, T[]>();
  for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
  return m;
}

type NhhRow = Pub & {year_fy: string; zone_no: string; zone_name: string; nhh_tariff_floored_p_kwh: string};
type TdrRow = Pub & {year_fy: string; tariff_gbp_site_day: string};

const NHH = parseCsv<NhhRow>(nhhCsv);
const TDR = parseCsv<TdrRow>(tdrCsv);

/** The TDR standing charge (£ per meter per day) by year. It's the same everywhere, and only exists from April 2023. */
const TDR_BY_YEAR = new Map([...groupBy(TDR, (r) => r.year_fy).values()].map((pubs) => {
  const {row, status} = pickBest(pubs);
  return [+row.year_fy, {gbpDay: +row.tariff_gbp_site_day, status}];
}));

/** One TNUoS zone, which lines up one-to-one with a DNO region. `id` is the DNO's BSC id, the same `?region=` the DUoS page uses. */
export interface Zone { id: string; zoneNo: number; zoneName: string; area: string; region: string; code: string }
const REGION = new Map(G.data.dnoRegions.map((r) => [r.id, r]));
export const ZONES: Zone[] = parseCsv(zoneCsv).map((z) => {
  const region = z.gsp_letter.replace("_", "");
  const r = REGION.get(region);
  return {id: z.bsc_id, zoneNo: +z.tnuos_zone_no, zoneName: z.tnuos_zone_name, area: r?.name ?? z.tnuos_zone_name, region, code: r?.code ?? z.bsc_id};
}).sort((a, b) => a.zoneNo - b.zoneNo); // zone numbers run north to south
export const ZONE_BY_ID = new Map(ZONES.map((z) => [z.id, z]));
const ZONE_BY_NO = new Map(ZONES.map((z) => [z.zoneNo, z]));
export const DEFAULT_ZONE = "EELC";

export interface TnuosRecord {
  zone: Zone;
  fy: number;
  year: string;
  /** Locational rate, p/kWh in the evening peak (floored at zero). */
  peakPKwh: number;
  /** TDR standing charge, £ a day (0 before April 2023). */
  tdrGbpDay: number;
  /** The weaker of the two publications behind this year's numbers. */
  status: Status;
}

const STRENGTH: Status[] = ["final", "draft", "forecast"];
export const RECORDS: TnuosRecord[] = [...groupBy(NHH, (r) => `${r.zone_no}|${r.year_fy}`).values()].flatMap((pubs) => {
  const {row, status} = pickBest(pubs);
  const zone = ZONE_BY_NO.get(+row.zone_no);
  if (!zone) return [];
  const fy = +row.year_fy;
  const tdr = TDR_BY_YEAR.get(fy);
  const weaker = tdr && STRENGTH.indexOf(tdr.status) > STRENGTH.indexOf(status) ? tdr.status : status;
  return [{zone, fy, year: yearLabel(fy), peakPKwh: +row.nhh_tariff_floored_p_kwh, tdrGbpDay: tdr?.gbpDay ?? 0, status: weaker}];
});

export const YEARS = [...new Set(RECORDS.map((r) => r.fy))].sort((a, b) => a - b);
/** Years where every zone has final tariffs. */
export const FINAL_YEARS = YEARS.filter((fy) => RECORDS.filter((r) => r.fy === fy).every((r) => r.status === "final"));
export const yearStatus = (fy: number): Status => RECORDS.filter((r) => r.fy === fy).reduce<Status>((s, r) => (STRENGTH.indexOf(r.status) > STRENGTH.indexOf(s) ? r.status : s), "final");

const byKey = new Map(RECORDS.map((r) => [`${r.zone.id}|${r.fy}`, r]));
export const record = (zone: string, fy: number) => byKey.get(`${zone}|${fy}`);

/** The financial year in force today (they run 1 April to 31 March), or the latest final year if that's missing. */
export function currentYear(today = new Date()) {
  const fy = today.getFullYear() + (today.getMonth() >= 3 ? 1 : 0);
  return YEARS.includes(fy) ? fy : FINAL_YEARS.at(-1)!;
}

/** The first year with a TDR standing charge: the Targeted Charging Review took effect in April 2023. */
export const TCR_FY = 2024;
/** RIIO-ET3, the transmission price control from April 2026. */
export const ET3_FY = 2027;

export interface Costs { peak: number; standing: number; total: number }
/** Annual TNUoS (£) for `kwh` a year with `peakShare` of it used in the evening peak. */
export function annualCost(r: TnuosRecord, kwh: number, peakShare: number): Costs {
  const peak = kwh * peakShare * LLF * r.peakPKwh / 100;
  const standing = r.tdrGbpDay * 365;
  return {peak, standing, total: peak + standing};
}

/** Colours: the peak charge shares DUoS's red band (it's the same 4–7pm window); the standing charge is neutral, as on the DUoS page. */
export const PART = {
  peak: {label: "Evening peak (locational)", token: "critical"},
  standing: {label: "Standing charge (TDR)", token: "line-strong"},
} as const;
export const cssVar = (token: string) => `var(--${token})`;
