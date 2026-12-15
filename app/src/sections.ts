// The site's top-level sections ("domains"). Each owns a folder under src/domains/.

export interface Piece {
  title: string;
  path: string;
  summary: string;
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
  {name: "Road", path: "/road/",
    blurb: "Every men's and women's WorldTour season since 2020: every stage, the standings after each one, and who wore which jersey."},
  {name: "Riders", path: "/riders/",
    blurb: "Every result we have for a rider on one page: cyclocross since 2018–19 and the road since 2020."},
];
