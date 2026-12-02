import {useSearchParams} from "react-router";
import {Badge, Breadcrumbs, Callout, Select} from "../../../gridline";
import {useTitle} from "../../../shell/useTitle";
import {BandGrid} from "./BandGrid";
import {Calculator} from "./Calculator";
import {CompareRegions} from "./CompareRegions";
import {currentYear, DEFAULT_DNO, DNO_BY_ID, DNOS, GAPS} from "./data";
import {RegionHistory} from "./RegionHistory";
import {Trends} from "./Trends";
import "./duos.css";

/** The page-wide region, kept in the URL (?region=EELC) so a view can be shared. */
function useRegion() {
  const [params, setParams] = useSearchParams();
  const q = params.get("region")?.toUpperCase();
  const region = q && DNO_BY_ID.has(q) ? q : DEFAULT_DNO;
  const setRegion = (id: string) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (id === DEFAULT_DNO) next.delete("region"); else next.set("region", id);
    return next;
  }, {replace: true, preventScrollReset: true});
  return [region, setRegion] as const;
}

export function DuosPage() {
  useTitle("DUoS: Distribution Use of System");
  const [region, setRegion] = useRegion();
  const year = currentYear();

  return <article className="duos">
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Energy", href: "/energy/"}, {label: "DUoS"}]} />
      <h1 className="display-l">Distribution Use of System</h1>
      <p className="body-l lede">
        Every electricity bill in Great Britain includes a charge you've almost certainly never heard of: DUoS. It pays
        for the wires, transformers and substations of your local distribution network, everything between the
        high-voltage national grid and the socket on your wall.
      </p>
    </div>

    <div className="duos-prose">
      <p>
        DUoS is set by the fourteen Distribution Network Operators (DNOs) that divide Great Britain between them. Each
        sets its own rates, which is why someone in South West England pays a noticeably different network charge from
        someone in Yorkshire on an otherwise identical tariff.
      </p>
      <h2 className="heading-2">Red, amber and green</h2>
      <p>The unit rate isn't flat. It changes through the day in three bands:</p>
      <ul className="duos-bands">
        <li><Badge tone="critical">Red</Badge> Peak demand, typically 16:00–19:00 on weekdays. By far the most expensive: 10 to 100 times the green rate in some regions.</li>
        <li><Badge tone="caution">Amber</Badge> The shoulders either side, mornings and early evenings.</li>
        <li><Badge tone="positive">Green</Badge> Nights, weekends and most of the rest of the day. Cheapest, sometimes close to free.</li>
      </ul>
      <p>
        The bands are a price signal: shift use out of the peak and the network needs less capacity, so everyone pays
        less in the long run. Alongside the unit rates there's a fixed daily charge, part of the standing charge on your
        bill, which covers the cost of being connected at all.
      </p>
    </div>

    <p className="body-s muted duos-regionnote">Pick your region: everything below follows it. You can also pick one on the map or the charts.</p>
    <div className="duos-regionbar">
      <Select label="Your region" value={region} onChange={(e) => setRegion(e.target.value)}
        options={DNOS.map((d) => ({value: d.id, label: `${d.area}: ${d.name}`}))} />
    </div>

    <section className="section stack">
      <h2 className="heading-2">Your region's rates</h2>
      <RegionHistory dno={region} year={year} />
    </section>

    <section className="section stack">
      <h2 className="heading-2">What it costs you</h2>
      <p>
        Estimate the DUoS part of a year's electricity bill. It's split between the three bands and the standing charge,
        so you can see how much the peak costs and what moving use out of it would save.
      </p>
      <Calculator key={region} dno={region} defaultYear={year} />
    </section>

    <section className="section stack">
      <h2 className="heading-2">Every region, side by side</h2>
      <BandGrid year={year} selected={region} onSelect={setRegion} />
      <CompareRegions year={year} selected={region} onSelect={setRegion} />
      <Trends selected={region} onSelect={setRegion} />
    </section>

    <section className="section duos-prose">
      <h2 className="heading-2">About this data</h2>
      <p>
        Rates come from each DNO's annual charging statement, published each spring for the charging year that starts
        on 1 April. All figures are for the Domestic Aggregated tariff class, which applies to standard household meters.
      </p>
      <p>
        The "typical home in this region" split uses the D0018 profile class 1 demand profile (settlement data for
        2023/24) to estimate how much of a household's electricity falls in each band. The share stays the same whatever
        the total, because using more electricity doesn't change the shape of a day.
      </p>
      {GAPS.length > 0 && <Callout tone="info" title="Gaps in the data">
        {GAPS.map((g) => `${g.dno.area} (${g.dno.short}): ${g.missing.join(", ")}`).join(" · ")}. These years weren't published in a
        standard format, so they're left out rather than estimated.
      </Callout>}
    </section>
  </article>;
}
