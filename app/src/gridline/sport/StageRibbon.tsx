import {useEffect, useRef} from "react";
import {stageShort, TERRAIN_LABEL, type Terrain} from "./terrain";

/** What the ribbon needs of a stage */
export interface RibbonStage { n: number; label: string | null; type: Terrain | null; from?: string | null; to?: string | null }

/** Gridline sport · StageRibbon. A stage race's stages as one row of cells coloured by terrain, numbered as raced. One component
 * for every place that lets you pick a stage (the stage page's navigator, the Story tab's scrubber), so they share
 * the cell size, the gap between cells and the states:
 *   - current: ringed (the stage you're on, or the playhead's)
 *   - after: faded (later than the stage picked, in Story)
 *   - tocome: outlined, no colour (not raced yet)
 * Before anything is raced every cell keeps its terrain colour (the route is the news); after, stages to come are
 * outlined. Cells are links (href), buttons (onPick), or with neither just the strip (a race not yet run has no
 * pages). The ribbon always has the full width, so its cells are the same size everywhere; controls that go with
 * it (Story's Play and Final) sit in their own row.
 * On a narrow screen the cells scroll sideways and the current one is kept in view.
 * The road season table's small strip and its key are the same picture at a smaller size, with no states.
 * title: each cell's tooltip (the section adds what it knows, such as the date); by default the stage, route and terrain. */
export function StageRibbon({stages, label, current, raced, after, href, onPick, pickToCome = true, title}: {
  stages: RibbonStage[];
  label: string;
  current: number | null;
  raced: number;
  after?: number;
  href?: (n: number) => string;
  onPick?: (n: number) => void;
  pickToCome?: boolean;
  title?: (s: RibbonStage) => string;
}) {
  const prologue = stages[0]?.label === "Prologue";
  const track = useRef<HTMLOListElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const ol = track.current, li = current ? (ol?.children[current - 1] as HTMLElement | undefined) : undefined;
    if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
    const left = li.offsetLeft - ol.offsetLeft, right = left + li.offsetWidth;
    if (first.current || left < ol.scrollLeft || right > ol.scrollLeft + ol.clientWidth) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      ol.scrollTo({left: left - ol.clientWidth / 2 + li.offsetWidth / 2, behavior: first.current || reduce ? "auto" : "smooth"});
    }
    first.current = false;
  }, [current]);
  const tip = title ?? ((s: RibbonStage) => `${s.label ?? `Stage ${stageShort(s.n, prologue)}`}`
    + `${s.from ? ` · ${s.from}${s.to && s.to !== s.from ? ` – ${s.to}` : ""}` : ""}${s.type ? ` · ${TERRAIN_LABEL[s.type]}` : ""}${s.n > raced ? " · to come" : ""}`);
  return <div className="gs-ribbon">
    <ol ref={track} className="gs-ribbon-track" aria-label={label} style={{gridTemplateColumns: `repeat(${stages.length}, minmax(28px, 1fr))`}}>
      {stages.map((s) => {
        const cls = `gs-ribbon-cell gs-t-${s.type ?? "none"}${s.n === current ? " is-current" : ""}${after != null && s.n > after && s.n <= raced ? " is-after" : ""}${raced > 0 && s.n > raced ? " is-tocome" : ""}`;
        const text = stageShort(s.n, prologue);
        return <li key={s.n}>{href
          ? <a href={href(s.n)} className={cls} aria-current={s.n === current ? "page" : undefined} title={tip(s)}>{text}</a>
          : !onPick ? <span className={cls} title={tip(s)}>{text}</span>
          : <button type="button" className={cls} aria-pressed={s.n === current} title={tip(s)}
            disabled={!pickToCome && s.n > raced} onClick={() => onPick?.(s.n)}>{text}</button>}</li>;
      })}
    </ol>
  </div>;
}
