import * as React from 'react';
/** Where a cell goes on a phone, when its row becomes two or three lines:
 *
 *   lead  | main      | end (or action: a button)
 *   lead2 | sub, sub2 | end2
 *         | more
 *         | more2 … more4
 *
 * line: the whole second line, instead of sub, sub2 and end2. An empty cell takes no room, and neither does a row's
 * missing lead. hide: not shown on a phone (still read out by screen readers). */
export type StackSlot = 'lead' | 'lead2' | 'main' | 'line' | 'sub' | 'sub2' | 'more' | 'more2' | 'more3' | 'more4' | 'end' | 'end2' | 'action' | 'hide';
export interface StackTableProps {
    head: React.ReactNode;
    children?: React.ReactNode;
    label?: string;
    dense?: boolean;
    className?: string;
    wrapClassName?: string;
    /** Stack on a phone (640px and under; the default) or on a tablet too (1000px and under), for a table too wide to fit one. */
    stackAt?: 'phone' | 'tablet';
}
export type StackThProps = React.ThHTMLAttributes<HTMLTableCellElement> & {
    onPhone?: boolean;
    /** The column's width when it's a table, such as '9em' or '30%'. Setting any makes the table's layout fixed, so tables
     * with the same widths line up one under another. */
    width?: string;
};
export type StackCellProps = React.TdHTMLAttributes<HTMLTableCellElement> & {
    at: StackSlot;
    label?: string;
};
export interface StackGroupProps {
    cols: number;
    className?: string;
    children?: React.ReactNode;
}
/** The table. `head` is its StackTh cells; `children` its StackRow and StackGroup rows. The roles are the ones a table
 * has anyway, written out because some browsers drop them once a table isn't laid out as one. A row's link to the thing
 * it lists can take the class `gl-stack-open`: on a phone the whole row opens it, and its other links still work. */
export declare function StackTable(p: StackTableProps): React.ReactElement;
/** A column heading: read out on a phone, not shown, unless `onPhone` (for a heading that holds a key). `width` sets the
 * column's width. */
export declare function StackTh(p: StackThProps): React.ReactElement;
export declare function StackRow(p: React.HTMLAttributes<HTMLTableRowElement>): React.ReactElement;
/** A cell, and its place on a phone. `label`: words put before it there, where its column heading isn't on show. */
export declare function StackCell(p: StackCellProps): React.ReactElement;
/** A heading row across the table, such as a month */
export declare function StackGroup(p: StackGroupProps): React.ReactElement;
