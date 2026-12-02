import {Breadcrumbs, Card, Icon} from "../../gridline";
import {useTitle} from "../../shell/useTitle";
import {ENERGY_PIECES} from "./pieces";
import "./energy.css";

export function EnergyHome() {
  useTitle("Energy");
  return <>
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Energy"}]} />
      <h1 className="display-l">Energy</h1>
      <p className="body-l lede">
        Data-driven pieces on UK electricity, built on a pricing model that covers the full cost stack for
        domestic electricity: network charges, policy levies, wholesale and retail, at half-hourly resolution
        for all 14 GB distribution regions.
      </p>
    </div>
    <div className="en-grid">
      {ENERGY_PIECES.map((p) => <a key={p.path} href={p.path} className="en-piece">
        <Card title={p.title} footer={<span className="en-go">Read <Icon name="arrow-right" size={16} /></span>}>
          <p className="body-s muted">{p.summary}</p>
        </Card>
      </a>)}
    </div>
  </>;
}
