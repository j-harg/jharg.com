import {Skeleton} from "../gridline";

/** Shown while a page's code or data loads. It fills the screen, so the footer starts below it and isn't pushed down
 * when the page arrives. */
export function PageLoading() {
  return <div className="page-loading"><Skeleton variant="chart" height={320} /></div>;
}
