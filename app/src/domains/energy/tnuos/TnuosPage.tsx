import {Link} from "react-router";
import {Badge, Breadcrumbs, Select} from "../../../gridline";
import {useTitle} from "../../../shell/useTitle";
import {useRegion} from "../useRegion";
import {Calculator} from "./Calculator";
import {CompareZones} from "./CompareZones";
import {currentYear, DEFAULT_ZONE, ET3_FY, FINAL_YEARS, LLF, PEAK_WINDOW, record, TCR_FY, yearLabel, YEARS, ZONE_BY_ID, ZONES} from "./data";
import {Trends} from "./Trends";
import {ZoneHistory} from "./ZoneHistory";
import "./tnuos.css";

const tdrRise = (() => {
  const a = record(DEFAULT_ZONE, ET3_FY - 1)?.tdrGbpDay, b = record(DEFAULT_ZONE, ET3_FY)?.tdrGbpDay;
  return a && b ? {from: a * 100, to: b * 100, pct: Math.round((b / a - 1) * 100)} : null;
})();

export function TnuosPage() {
  useTitle("TNUoS: Transmission Network Use of System");
  const [zone, setZone] = useRegion(ZONE_BY_ID, DEFAULT_ZONE);
  const fy = currentYear();
  const z = ZONE_BY_ID.get(zone)!;

  return <article className="tnuos">
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Energy", href: "/energy/"}, {label: "TNUoS"}]} />
      <h1 className="display-l">Transmission Network Use of System</h1>
      <p className="body-l lede">
        TNUoS pays for the high-voltage national grid: the 400kV and 275kV lines, transformers and substations that carry
        electricity across Great Britain, from where it's generated to the local networks that bring it to your door.
      </p>
    </div>

    <div className="tnuos-prose">
      <p>
        Like DUoS, it never appears by name on a bill. NESO, the National Energy System Operator, charges it to
        suppliers, who pass it on through their tariffs. On a standard variable tariff it's part of what the Ofgem price
        cap allows for.
      </p>
      <h2 className="heading-2">Two parts</h2>
      <ul className="tnuos-parts">
        <li><Badge tone="neutral">Standing</Badge><span>The <strong>Transmission Demand Residual</strong> (TDR): a flat daily charge
          per meter, the same for every household wherever it is and however much it uses.</span></li>
        <li><Badge tone="critical">Peak</Badge><span>A <strong>locational rate</strong>: a much smaller p/kWh charge on electricity
          used in the evening peak, {PEAK_WINDOW}. It's higher in the south, where demand outstrips local generation, and zero in
          the north.</span></li>
      </ul>

      <h2 className="heading-2">How it has changed</h2>
      <ol className="tnuos-timeline">
        <li>
          <span className="overline">To March 2023</span>
          <p>Everything was charged on peak use. Each of the 14 zones had its own rate, and all of them were above zero.</p>
        </li>
        <li>
          <span className="overline">April 2023 · Targeted Charging Review</span>
          <p>
            The residual, the part that recovers the grid's fixed costs, moved into the flat TDR standing charge. Only the
            locational part stayed on peak use, and northern zones, with more generation than demand, fell to zero. Costs
            converged sharply across regions.
          </p>
        </li>
        <li>
          <span className="overline">April 2026 · RIIO-ET3</span>
          <p>
            The method didn't change, but the revenue did: the new price control funds a large build-out of the grid for net
            zero, and it lands on the standing charge.
            {tdrRise && <> The TDR went up {tdrRise.pct}%, from {tdrRise.from.toFixed(2)}p to {tdrRise.to.toFixed(2)}p a day.</>}
          </p>
        </li>
      </ol>
    </div>

    <p className="body-s muted tnuos-regionnote">Pick your region: everything below follows it. You can also pick one on the map or the charts.</p>
    <div className="tnuos-regionbar">
      <Select label="Your region" value={zone} onChange={(e) => setZone(e.target.value)}
        options={ZONES.map((r) => ({value: r.id, label: `${r.area} (zone ${r.zoneNo})`}))} />
    </div>

    <section className="section stack">
      <h2 className="heading-2">Your region's charges</h2>
      <ZoneHistory zone={zone} fy={fy} />
    </section>

    <section className="section stack">
      <h2 className="heading-2">What it costs you</h2>
      <p className="tnuos-prose">
        Estimate the TNUoS part of a year's electricity bill. Since 2023 it's mostly standing charge, so how much you use
        matters far less than it does for DUoS, and when you use it matters only in the southern zones.
      </p>
      <Calculator key={zone} zone={zone} defaultYear={fy} />
    </section>

    <section className="section stack">
      <h2 className="heading-2">Every region, side by side</h2>
      <CompareZones year={fy} selected={zone} onSelect={setZone} />
      <Trends selected={zone} onSelect={setZone} />
    </section>

    <section className="section tnuos-prose">
      <h2 className="heading-2">About this data</h2>
      <p>
        Rates come from NESO's tariff statements, published on the NESO Data Portal. For each year the page uses the final
        tariffs where they exist, otherwise the latest draft, otherwise the latest forecast. Final tariffs run
        to {yearLabel(FINAL_YEARS.at(-1)!)}; NESO's forecasts go on to {yearLabel(YEARS.at(-1)!)}.
      </p>
      <p>
        The locational rate is charged at grid supply points, on metered demand grossed up for losses on the distribution
        network. This page uses a flat line loss factor of {LLF}; the real factor varies by region and season, typically
        1.07 to 1.10 for a household connection.
      </p>
      <p>
        There was no TDR standing charge before April {TCR_FY - 1}, so for those years the whole charge is on peak use.
        Forecasts and drafts are subject to revision, and they aren't what Ofgem's price cap allows for.
      </p>
      <p className="tnuos-links">
        <Link to={`/energy/duos/${zone === DEFAULT_ZONE ? "" : `?region=${zone}`}`}>DUoS: distribution charges in {z.area} →</Link>
        <a href="/energy/electricity-pricing/">How electricity is priced →</a>
      </p>
    </section>
  </article>;
}
