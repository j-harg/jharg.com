import {useState, type CSSProperties, type ReactNode} from "react";
import {Link} from "react-router";
import {Breadcrumbs, Card, Slider} from "../../../gridline";
import {useTrackFirstChange} from "../../../lib/analytics";
import {useTitle} from "../../../shell/useTitle";
import "../article.css";
import "./pricing.css";

type Layer = "wholesale" | "network" | "policy" | "supplier";

/** Indicative shares of a typical 2024/25 domestic unit rate. */
const STACK: {layer: Layer; label: string; pct: number; note: string}[] = [
  {layer: "wholesale", label: "Wholesale", pct: 37, note: "Spot price and the BSUoS balancing charge"},
  {layer: "network", label: "Network", pct: 23, note: "DUoS, TNUoS and AAHEDC"},
  {layer: "policy", label: "Policy levies", pct: 23, note: "RO, FIT, CfD, Capacity Market, ECO, WHD"},
  {layer: "supplier", label: "Supplier and VAT", pct: 17, note: "Operating costs, margin, 5% VAT"},
];
const layerVar = (l: Layer) => ({"--layer": `var(--cost-${l})`}) as CSSProperties;

export function PricingPage() {
  useTitle("How electricity is priced");

  return <article className="pricing">
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Energy", href: "/energy/"}, {label: "Pricing overview"}]} />
      <h1 className="display-l">How electricity is priced</h1>
      <p className="body-l lede">
        Why does your electricity cost what it does, why does it move, and why might someone in Wales pay more than someone
        in London? The answer is in the stack of costs your supplier pays to get each unit to you.
      </p>
    </div>

    <div className="en-prose">
      <p>
        Suppliers model that stack, add up its parts, put a margin on top and set the result as your tariff. This page goes
        through each layer in turn.
      </p>
    </div>

    <section className="section stack">
      <h2 className="heading-2">The cost stack</h2>
      <p className="en-prose">A domestic unit rate in Great Britain is built from four broad layers.</p>
      <Card title="What makes up a unit of electricity" subtitle="Indicative share of the unit rate, typical 2024/25 domestic tariff"
        footer="Indicative only. During the 2022–23 energy crisis, wholesale was more than 60% of the unit rate. Choose a layer to read about it.">
        <div className="pricing-stack" role="img" aria-label={STACK.map((s) => `${s.label} ${s.pct}%`).join(", ")}>
          {STACK.map((s) => <a key={s.layer} href={`#${s.layer}`} style={{...layerVar(s.layer), flexGrow: s.pct}} title={`${s.label}: ${s.pct}%`}>
            <span className="pricing-stack-pct">{s.pct}%</span>
          </a>)}
        </div>
        <ul className="pricing-stack-key">
          {STACK.map((s) => <li key={s.layer} style={layerVar(s.layer)}>
            <a href={`#${s.layer}`} className="label">{s.label}</a>
            <span className="caption muted">{s.note}</span>
          </li>)}
        </ul>
      </Card>
    </section>

    <section className="section en-prose">
      <h2 className="heading-2">The layers in detail</h2>

      <Layer id="wholesale" title="Wholesale">
        <p>
          The half-hourly market price for electricity, paid at transmission level. On top of it comes BSUoS (Balancing
          Services Use of System), which NESO charges each half-hour to cover the cost of keeping the grid in balance. Both
          are billed on gross transmission volume.
        </p>
      </Layer>

      <Layer id="network" title="Network">
        <p>Three separate charges pay for the wires:</p>
        <div className="gl-table-wrap">
          <table className="gl-table">
            <thead><tr><th scope="col">Charge</th><th scope="col">Who charges it</th><th scope="col">What it pays for</th></tr></thead>
            <tbody>
              <tr><td><Link className="tap" to="/energy/duos/">DUoS</Link></td><td>The 14 regional DNOs</td><td>The local distribution network, from substation to meter</td></tr>
              <tr><td><Link className="tap" to="/energy/tnuos/">TNUoS</Link></td><td>NESO</td><td>The high-voltage transmission network across GB</td></tr>
              <tr><td><Link className="tap" to="/energy/aahedc/">AAHEDC</Link></td><td>NESO</td><td>Help with the north of Scotland's high distribution costs</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          DUoS is where regions differ most: rates vary by up to four times between DNO areas, and by time of
          day. <Link to="/energy/duos/">Explore DUoS by region →</Link>
        </p>
      </Layer>

      <Layer id="policy" title="Policy levies">
        <p>Flat per-kWh charges, set each year, that fund government energy policy:</p>
        <dl className="pricing-levies">
          <dt>RO</dt><dd>Renewables Obligation: support for renewable generation</dd>
          <dt>FIT</dt><dd>Feed-in Tariff: payments to older small-scale generation</dd>
          <dt>CfD</dt><dd>Contracts for Difference: the newer support scheme for renewables</dd>
          <dt>CM</dt><dd>Capacity Market levy: paying for backup capacity to stay available</dd>
          <dt>ECO, WHD</dt><dd>Energy Company Obligation and Warm Home Discount: social obligations</dd>
        </dl>
      </Layer>

      <Layer id="supplier" title="Supplier costs and VAT">
        <p>Metering, customer service, hedging and a retail margin, with 5% VAT on the total.</p>
      </Layer>
    </section>

    <section className="section stack">
      <h2 className="heading-2">Losses and the volume hierarchy</h2>
      <p className="en-prose">
        Some electricity is lost as heat in the wires: roughly 7–10% of what generators put in never reaches a meter. So
        suppliers buy more wholesale energy than their customers use, and each charge is levied on a different volume,
        depending on where in the network it applies.
      </p>
      <LossChain />
    </section>

    <section className="section stack">
      <h2 className="heading-2">The formula</h2>
      <p className="en-prose">For each half-hour, the cost of serving one unit of metered demand is:</p>
      <pre className="pricing-formula" aria-label="The cost formula">
        <span>cost = (  </span><T l="wholesale">f × spot</T>   <span>+ </span><T l="wholesale">f × BSUoS</T>{"\n"}
        <span>        + </span><T l="network">g × TNUoS</T>  <span>+ </span><T l="network">g × AAHEDC</T>{"\n"}
        <span>        + </span><T l="network">d × DUoS</T>   <span>+ </span><T l="policy">d × RO</T>  <span>+ </span><T l="policy">d × FIT</T>  <span>+ </span><T l="policy">d × ECO</T>  <span>+ </span><T l="policy">d × WHD</T>{"\n"}
        <span>        + </span><T l="supplier">supplier opex + margin</T> <span>)</span>{"\n"}
        <span>       × </span><T l="supplier">1.05</T><span>   VAT</span>
      </pre>
      <p className="en-prose">
        Because the volumes nest (d → g → f), charges at transmission level are scaled up by <strong>both</strong> the line
        loss factor and the transmission loss multiplier. A customer with a high loss factor costs their supplier more in
        wholesale and BSUoS, even at the same spot price.
      </p>
    </section>
  </article>;
}

function Layer({id, title, children}: {id: Layer; title: string; children: ReactNode}) {
  return <div id={id} className="pricing-layer" style={layerVar(id)}>
    <h3 className="heading-4">{title}</h3>
    {children}
  </div>;
}

/** A formula term in its layer's colour. */
function T({l, children}: {l: Layer; children: ReactNode}) {
  return <span className="pricing-term" style={layerVar(l)}>{children}</span>;
}

const D = 1000;

/** d → g → f for 1,000 kWh at the meter, with the charges levied on each. */
function LossChain() {
  const [llf, setLlf] = useState(1.08);
  const [tlm, setTlm] = useState(1.01);
  useTrackFirstChange([llf, tlm], "calculator_used", {page: "electricity-pricing"});
  const g = D * llf, f = g * tlm;
  const kwh = (v: number) => `${Math.round(v).toLocaleString("en-GB")} kWh`;
  const steps = [
    {sym: "d", name: "Metered demand", value: kwh(D), how: "What the customer uses", charges: "DUoS, RO, FIT, ECO, WHD"},
    {sym: "g", name: "At the grid supply point", value: kwh(g), how: `d × LLF (${llf.toFixed(2)})`, charges: "TNUoS, AAHEDC"},
    {sym: "f", name: "At transmission level", value: kwh(f), how: `g × TLM (${tlm.toFixed(3)})`, charges: "Wholesale spot, BSUoS, NCC"},
  ];

  return <Card title="How much electricity each charge is levied on" subtitle={`For ${kwh(D)} used at the meter`}
    footer="LLF is set per DNO and time period, typically 1.07–1.10 for a household. TLM is set per zone and BSC season, typically 1.00–1.02.">
    <div className="en-controls">
      <Slider label="Line loss factor (LLF)" min={1} max={1.12} step={0.01} value={llf} onChange={setLlf} format={(v) => v.toFixed(2)} />
      <Slider label="Transmission loss multiplier (TLM)" min={1} max={1.03} step={0.001} value={tlm} onChange={setTlm} format={(v) => v.toFixed(3)} />
    </div>
    <ol className="pricing-chain">
      {steps.map((s) => <li key={s.sym}>
        <div className="pricing-chain-head"><span className="pricing-sym">{s.sym}</span><span className="label">{s.name}</span></div>
        <div className="data-l">{s.value}</div>
        <div className="caption muted">{s.how}</div>
        <div className="body-s pricing-chain-charges"><span className="overline">Charged here</span>{s.charges}</div>
      </li>)}
    </ol>
    <p className="body-s muted pricing-chain-note">
      Wholesale is bought on {((f / D - 1) * 100).toFixed(1)}% more energy than the customer uses.
    </p>
  </Card>;
}
