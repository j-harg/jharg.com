import type {Piece} from "../../sections";

// The energy articles. `legacy` ones are still Observable Framework pages (src/energy/…);
// drop the flag as each moves into the app.
export const ENERGY_PIECES: Piece[] = [
  {title: "Electricity pricing: overview", path: "/energy/electricity-pricing/", legacy: true,
    summary: "How the unit rate on your bill is built up: wholesale, network, policy levies, losses, and the formula that ties them together."},
  {title: "DUoS: Distribution Use of System", path: "/energy/duos/", legacy: true,
    summary: "The network charges that vary by region and time of day, built up from DNO charging statements going back to 2022."},
  {title: "TNUoS: Transmission Network Use of System", path: "/energy/tnuos/", legacy: true,
    summary: "How transmission charges have changed through the TCR (2023) and RIIO-ET3 (2026), and what the official forecasts show."},
  {title: "AAHEDC: High-cost distribution levy", path: "/energy/aahedc/", legacy: true,
    summary: "The flat national levy that cross-subsidises northern Scotland's distribution network."},
];
