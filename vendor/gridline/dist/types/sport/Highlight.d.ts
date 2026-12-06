import * as React from 'react';
/** A YouTube video's page */
export declare function youtubeUrl(id: string): string;
/** A YouTube video's 320×180 thumbnail */
export declare function youtubeThumb(id: string): string;
/** A video's length: 437 -> "7:17" */
export declare function runtime(s: number | null | undefined): string;
/** A play triangle (an SVG, so iOS doesn't swap in an emoji). Sized by the text around it. */
export declare function PlayIcon(): React.ReactElement;
export interface HighlightLinkProps {
    id: string; /** where it opens, if not its YouTube page */
    url?: string; /** the thumbnail, if not YouTube's */
    thumb?: string;
    layout?: 'row' | 'stack' | 'chip';
    overline?: React.ReactNode;
    title: React.ReactNode;
    caption?: React.ReactNode; /** the video's length, shown on the thumbnail */
    seconds?: number | null; /** a colour for the overline (a series, say) */
    accent?: string;
    tip?: string;
    onOpen?: () => void;
}
/**
 * A link to a race's highlights on YouTube (opened there, never embedded), with its thumbnail.
 * - `row`: thumbnail beside the text, with a play button and the length: "watch this" by a result.
 * - `stack`: thumbnail on top, for a grid of the latest videos (put them in a `.gs-video-grid`).
 * - `chip`: a small thumbnail and two lines, for a few in a row (put them in a `.gs-video-chips`).
 */
export declare function HighlightLink({ id, url, thumb, layout, overline, title, caption, seconds, accent, tip, onOpen }: HighlightLinkProps): React.ReactElement;
