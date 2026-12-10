/** How to use a chart, worded for the device: `mouse` where there's a pointer to hover with, else `touch`. Check that a
 * tap really does what `touch` says. Styles in shell.css. */
export function Hint({mouse, touch}: {mouse: string; touch: string}) {
  return <><span className="hint-mouse">{mouse}</span><span className="hint-touch">{touch}</span></>;
}
