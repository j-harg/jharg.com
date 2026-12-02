import type {Piece} from "../../sections";

// The energy articles, in the order the landing page lists them. Each has a route in main.tsx
// and a static page in scripts/postbuild.mjs.
export const ENERGY_PIECES: Piece[] = [
  {title: "Electricity pricing: overview", path: "/energy/electricity-pricing/",
    summary: "How the unit rate on your bill is built up: wholesale, network, policy levies, losses, and the formula that ties them together."},
  {title: "DUoS: Distribution Use of System", path: "/energy/duos/",
    summary: "The network charges that vary by region and time of day, built up from DNO charging statements going back to 2022."},
  {title: "TNUoS: Transmission Network Use of System", path: "/energy/tnuos/",
    summary: "How transmission charges have changed through the TCR (2023) and RIIO-ET3 (2026), and what the official forecasts show."},
  {title: "AAHEDC: High-cost distribution levy", path: "/energy/aahedc/",
    summary: "The flat national levy that cross-subsidises northern Scotland's distribution network."},
];
