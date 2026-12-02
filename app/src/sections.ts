// The site's top-level sections ("domains"). Each owns a folder under src/domains/.

export interface Piece {
  title: string;
  path: string;
  summary: string;
  /** Still an Observable Framework page (full page load) rather than an app route. */
  legacy?: boolean;
}

export interface Section {
  name: string;
  path: string;
  blurb: string;
}

export const SECTIONS: Section[] = [
  {name: "Energy", path: "/energy/",
    blurb: "How the unit rate on a UK electricity bill is built up, region by region and half hour by half hour."},
  {name: "Cyclocross", path: "/cx/",
    blurb: "The whole 2026–27 season in one place: calendar, UK start times, where to watch, results and videos. It updates itself daily."},
];
