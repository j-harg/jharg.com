import type {ReactNode} from "react";

/** A YouTube video's page and its 320×180 thumbnail */
export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** 437 -> "7:17" */
export const runtime = (s: number | null | undefined) => (s == null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

/** A play triangle (an SVG, so iOS doesn't swap in an emoji). Sized by the text around it. */
export const PlayIcon = () => <svg className="gs-play" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" /></svg>;

/**
 * A link to a race's highlights on YouTube (opened there, never embedded), with its thumbnail.
 * - `row`: thumbnail beside the text, with a play button and the length: "watch this" by a result.
 * - `stack`: thumbnail on top, for a grid of the latest videos (put them in a `.gs-video-grid`).
 * - `chip`: a small thumbnail and two lines, for a few in a row (put them in a `.gs-video-chips`).
 */
export function HighlightLink({id, url, layout = "row", overline, title, caption, seconds, accent, tip, onOpen}: {
  id: string; url?: string; layout?: "row" | "stack" | "chip"; overline?: ReactNode; title: ReactNode; caption?: ReactNode;
  /** the video's length, shown on the thumbnail */
  seconds?: number | null;
  /** a colour for the overline (a series, say) */
  accent?: string;
  tip?: string; onOpen?: () => void;
}) {
  const chip = layout === "chip";
  return <a className={`gs-video gs-video-${layout}`} href={url ?? youtubeUrl(id)} target="_blank" rel="noopener" title={tip} onClick={onOpen}>
    <span className="gs-video-thumb"><img src={youtubeThumb(id)} alt="" loading="lazy" />
      {!chip && <span className="gs-video-play"><PlayIcon /></span>}
      {!chip && seconds != null && <span className="gs-video-len">{runtime(seconds)}</span>}</span>
    <span className={`gs-video-body${chip ? " body-s" : ""}`}>
      {overline && <span className="overline gs-video-overline" style={accent ? {color: accent} : undefined}>{overline}</span>}
      <span className={layout === "row" ? "heading-4" : "label"}>{title}</span>
      {caption && <span className="caption muted">{caption}</span>}
    </span>
  </a>;
}
