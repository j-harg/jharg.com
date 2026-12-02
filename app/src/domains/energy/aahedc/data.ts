// AAHEDC tariffs from ../uk-pricing-model (publish/duos/build_data.py → src/data/). Bundled at build time.
import csv from "@energy-data/aahedc_tariffs.csv?raw";
import {groupBy, LLF, parseCsv, pickBest, yearLabel, type Pub, type Status} from "../neso";

export {LLF, STATUS_LABEL, yearLabel} from "../neso";

type Row = Pub & {year_fy: string; total_scheme_p_kwh: string; shetland_p_kwh: string; aahedc_ex_shetland_p_kwh: string};

export interface AahedcYear {
  fy: number;
  year: string;
  /** p/kWh: the whole scheme, the main levy and the Shetland Assistance Amount. */
  total: number; main: number; shetland: number;
  status: Status;
}

export const YEARS: AahedcYear[] = [...groupBy(parseCsv<Row>(csv), (r) => r.year_fy).values()].map((pubs) => {
  const {row, status} = pickBest(pubs);
  const fy = +row.year_fy;
  return {fy, year: yearLabel(fy), total: +row.total_scheme_p_kwh, main: +row.aahedc_ex_shetland_p_kwh, shetland: +row.shetland_p_kwh, status};
}).sort((a, b) => a.fy - b.fy);

export const TYPICAL_KWH = 2700;

/** £ a year for `kwh` of metered use: the levy is charged on demand at the grid supply point, so it's grossed up for losses. */
export const annualCost = (pKwh: number, kwh: number) => kwh * LLF * pKwh / 100;

/** The two parts of the rate. Neither has an energy meaning, so they're neutral. */
export const PART = {
  main: {label: "Main levy", token: "ink-muted"},
  shetland: {label: "Shetland Assistance", token: "line-strong"},
} as const;
export const cssVar = (token: string) => `var(--${token})`;
