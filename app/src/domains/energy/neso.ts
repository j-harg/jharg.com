// Helpers for NESO tariff files in src/data (TNUoS, AAHEDC): parsing, year names and which publication to use.

/** These files have no quoted fields, so a plain split is enough. */
export function parseCsv<T = Record<string, string>>(text: string): T[] {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], v])) as T);
}

/** Line loss factor: NESO charges on demand at the grid supply point, so meter readings are grossed up. Real values run 1.07–1.10. */
export const LLF = 1.08;

/** NESO's financial years are named by the year they end in: 2027 is April 2026 to March 2027, "2026/27". */
export const yearLabel = (fy: number) => `${fy - 1}/${String(fy).slice(2)}`;

export type Status = "final" | "draft" | "forecast";
export const STATUS_LABEL: Record<Status, string> = {final: "Final", draft: "Draft", forecast: "Forecast"};
/** Strongest first. */
export const STATUS_ORDER: Status[] = ["final", "draft", "forecast"];

export interface Pub { publication: string; published_date: string }
/** NESO publishes forecasts, then a draft, then the final tariffs. Use the final if there is one, else the latest draft, else the latest forecast. */
export function pickBest<T extends Pub>(pubs: T[]): {row: T; status: Status} {
  const latest = (kind: string) => pubs.filter((p) => p.publication === kind).sort((a, b) => b.published_date.localeCompare(a.published_date))[0];
  const final = latest("Final"), draft = latest("Draft"), forecast = latest("Forecast");
  if (final) return {row: final, status: "final"};
  if (draft) return {row: draft, status: "draft"};
  return {row: forecast, status: "forecast"};
}

export function groupBy<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, T[]>();
  for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
  return m;
}
