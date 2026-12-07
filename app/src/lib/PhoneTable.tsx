import "./phonetable.css";

/** Where a cell goes on a phone, when the row becomes two or three lines:
 *
 *   lead  | main      | end (or action: a button)
 *   lead2 | sub, sub2 | end2
 *         | more
 *         | more2 … more4
 *
 * line: the whole second line, instead of sub, sub2 and end2. An empty cell takes no room, and neither does a row's
 * missing lead.
 * hide: not shown on a phone (still read out by screen readers). */
export type Slot = "lead" | "lead2" | "main" | "line" | "sub" | "sub2" | "more" | "more2" | "more3" | "more4" | "end" | "end2" | "action" | "hide";

/** Gridline's table, whose rows become short stacked blocks on a phone (640px and under) instead of scrolling
 * sideways. It's one table at every width: the CSS places each cell by its slot. The roles are the ones a table has
 * anyway; they're written out because some browsers drop them when a table isn't laid out as one.
 *
 * A row with a link to the thing it lists can give that link the class `pt-open`: on a phone the whole row opens it,
 * and the row's other links still work. */
export function PhoneTable({className = "", wrapClassName = "", label, head, children}: {className?: string; wrapClassName?: string;
  label?: string; head: React.ReactNode; children: React.ReactNode}) {
  return <div className={`gl-table-wrap pt-wrap ${wrapClassName}`}>
    <table role="table" aria-label={label} className={`gl-table pt ${className}`}>
      <thead role="rowgroup"><tr role="row">{head}</tr></thead>
      <tbody role="rowgroup">{children}</tbody>
    </table>
  </div>;
}

/** A column heading. onPhone: keep it on show on a phone, for a heading that holds a key (the others are only read out). */
export function Th({onPhone, className = "", ...rest}: React.ThHTMLAttributes<HTMLTableCellElement> & {onPhone?: boolean}) {
  return <th scope="col" role="columnheader" className={`${onPhone ? "pt-th-show" : ""} ${className}`} {...rest} />;
}

export function Tr(props: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr role="row" {...props} />;
}

/** label: words put before the cell on a phone, where its column heading isn't on show ("Stage wins 4, 9") */
export function Td({at, label, className = "", ...rest}: React.TdHTMLAttributes<HTMLTableCellElement> & {at: Slot; label?: string}) {
  return <td role="cell" data-label={label} className={`pt-${at} ${className}`} {...rest} />;
}

/** A heading row across the table (a month) */
export function GroupRow({cols, className = "", children}: {cols: number; className?: string; children: React.ReactNode}) {
  return <tr role="row" className={`pt-group ${className}`}><td role="cell" colSpan={cols} className="overline">{children}</td></tr>;
}
