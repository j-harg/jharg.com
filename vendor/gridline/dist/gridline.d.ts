import type * as React from 'react';

/** A colour token name from tokens.json (e.g. "fuel-wind", "current"), or a raw CSS colour. */
export type ColorToken = string;
export type Fuel = 'wind' | 'solar' | 'hydro' | 'nuclear' | 'gas' | 'coal' | 'oil' | 'biomass' | 'storage' | 'interconnector' | 'other';
export type Tone = 'neutral' | 'current' | 'positive' | 'caution' | 'critical' | 'info' | 'live';
export type ScaleName = 'carbon' | 'price';
type Opt = string | { value: string; label: string; disabled?: boolean };

export interface IconProps { name: string; size?: 16 | 20 | 24 | number; color?: ColorToken; label?: string; className?: string }
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'lg'; icon?: string; iconRight?: string }
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { icon: string; label: string; variant?: ButtonProps['variant']; size?: 'sm' }
export interface TextFieldProps { label: string; value?: string; defaultValue?: string; onChange?: React.ChangeEventHandler<HTMLInputElement>; placeholder?: string; help?: string; error?: string; unit?: string; type?: string; disabled?: boolean }
export interface SelectProps { label: string; options: Opt[]; value?: string; defaultValue?: string; onChange?: React.ChangeEventHandler<HTMLSelectElement>; help?: string; error?: string; disabled?: boolean }
export interface CheckboxProps { label: string; checked?: boolean; defaultChecked?: boolean; onChange?: React.ChangeEventHandler<HTMLInputElement>; disabled?: boolean }
export interface RadioGroupProps { label: string; options: Opt[]; value?: string; defaultValue?: string; onChange?: (value: string) => void }
export interface SwitchProps { label: string; checked?: boolean; defaultChecked?: boolean; onChange?: React.ChangeEventHandler<HTMLInputElement>; disabled?: boolean }
export interface SegmentedControlProps { label: string; options: Opt[]; value?: string; defaultValue?: string; onChange?: (value: string) => void }
export interface SliderProps { label: string; min?: number; max?: number; step?: number; value?: number; defaultValue?: number; onChange?: (value: number) => void; format?: (value: number) => string; ticks?: string[] }
/** A number inside running text, set in Martian Mono at 0.9em. */
export interface NumProps { value: number | string; unit?: string; prefix?: string; digits?: number; signed?: boolean; strong?: boolean; children?: React.ReactNode }
export interface BadgeProps { tone?: Tone; icon?: string; children?: React.ReactNode }
export interface CardProps { title?: React.ReactNode; eyebrow?: string; subtitle?: string; actions?: React.ReactNode; footer?: React.ReactNode; floating?: boolean; children?: React.ReactNode; className?: string; style?: React.CSSProperties }
export interface StatProps { label: string; value: string; unit?: string; delta?: number; deltaUnit?: string; deltaDigits?: number; goodWhen?: 'up' | 'down'; meta?: string; trend?: number[]; trendColor?: ColorToken; size?: 'sm' }
export interface DataTableColumn<R = any> { key: string; label: string; numeric?: boolean; format?: (v: any, row: R) => React.ReactNode; render?: (v: any, row: R) => React.ReactNode }
export interface DataTableProps<R = any> { columns: DataTableColumn<R>[]; rows: R[]; rowKey?: string; selected?: string | number; dense?: boolean; caption?: string; maxHeight?: number }
export interface TooltipProps { content: React.ReactNode; open?: boolean; children: React.ReactNode }
export interface CalloutProps { tone?: 'info' | 'positive' | 'caution' | 'critical'; title?: string; action?: React.ReactNode; children?: React.ReactNode }
export interface ProgressBarProps { label: string; value: number; max?: number; target?: number; valueText?: string; color?: ColorToken; help?: string }
export interface TabsProps { tabs: { value: string; label: string; icon?: string; count?: number }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string }
export interface NavItem { label: string; href?: string; current?: boolean; icon?: string; badge?: React.ReactNode }
export interface TopBarProps { items?: NavItem[]; product?: string; actions?: React.ReactNode }
export interface SideNavProps { sections: { title?: string; items: NavItem[] }[]; label?: string }
export interface BreadcrumbsProps { items: { label: string; href?: string }[] }
export interface DialogProps { title: string; open?: boolean; onClose?: (() => void) | null; actions?: React.ReactNode; inline?: boolean; children?: React.ReactNode }
export interface ToastProps { title: string; tone?: 'info' | 'positive' | 'caution' | 'critical'; action?: React.ReactNode; onDismiss?: () => void; children?: React.ReactNode }
export interface SpinnerProps { size?: number; label?: string }
export interface SkeletonProps { variant?: 'text' | 'chart'; lines?: number; height?: number }
export interface EmptyStateProps { title: string; action?: React.ReactNode; children?: React.ReactNode }
export interface HexTileProps { size?: number; fill?: ColorToken; scale?: ScaleName; value?: number; label?: string; icon?: string; unit?: string; digits?: number; selected?: boolean }
/** Odd-row offset coordinates: odd rows shift right by half a hex. */
export interface HexCell { id: string; col: number; row: number; label?: string; name?: string; value?: number; fill?: ColorToken }
export interface HexMapProps { cells?: HexCell[]; scale?: ScaleName; scaleOptions?: { avg?: number }; size?: number; unit?: string; selected?: string; defaultSelected?: string; onSelect?: (cell: HexCell) => void; showValues?: boolean; label?: string }
export interface LegendItem { fuel?: Fuel; label?: string; color?: ColorToken; shape?: 'hex' | 'line'; dashed?: boolean; value?: React.ReactNode }
export interface LegendProps { items: LegendItem[]; label?: string }
export interface ScaleLegendProps { scale?: ScaleName; label?: string }
export interface GenerationMixProps { data: { fuel: Fuel; value: number }[]; variant?: 'bar' | 'waffle'; unit?: string; legend?: boolean; cells?: number; columns?: number; hexSize?: number; label?: string }
export interface MeritOrderProps { data: { fuel: Fuel; capacity: number; price: number; label?: string }[]; demand?: number; unit?: string; width?: number; height?: number }
export interface Series { name: string; values: number[]; color?: ColorToken; fuel?: Fuel; forecastFrom?: number; emphasis?: boolean; muted?: boolean }
export interface TimeSeriesProps { series: Series[]; kind?: 'line' | 'area' | 'step' | 'stacked'; unit?: string; now?: number; band?: [number, number]; yMin?: number; yMax?: number; xLabels?: string[]; width?: number; height?: number; legend?: boolean; label?: string }
export interface SparklineProps { values: number[]; color?: ColorToken; width?: number; height?: number; label?: string }
export interface FrequencyGaugeProps { value: number; min?: number; max?: number; band?: [number, number] }
export interface YieldStripProps { items: { fuel?: Fuel; icon?: string; color?: ColorToken; value: string; unit?: string; label: string }[]; label?: string }
export interface PathwayNode { id: string; label: string; year: number; status?: 'done' | 'active' | 'locked'; requires?: string[]; icon?: string; meta?: string }
export interface PathwayProps { nodes: PathwayNode[]; columnWidth?: number; label?: string }

export declare function Icon(p: IconProps): React.ReactElement;
export declare function Button(p: ButtonProps): React.ReactElement;
export declare function IconButton(p: IconButtonProps): React.ReactElement;
export declare function TextField(p: TextFieldProps): React.ReactElement;
export declare function Select(p: SelectProps): React.ReactElement;
export declare function Checkbox(p: CheckboxProps): React.ReactElement;
export declare function RadioGroup(p: RadioGroupProps): React.ReactElement;
export declare function Switch(p: SwitchProps): React.ReactElement;
export declare function SegmentedControl(p: SegmentedControlProps): React.ReactElement;
export declare function Slider(p: SliderProps): React.ReactElement;
export declare function Num(p: NumProps): React.ReactElement;
export declare function Badge(p: BadgeProps): React.ReactElement;
export declare function Card(p: CardProps): React.ReactElement;
export declare function Stat(p: StatProps): React.ReactElement;
export declare function DataTable<R>(p: DataTableProps<R>): React.ReactElement;
export declare function Tooltip(p: TooltipProps): React.ReactElement;
export declare function Callout(p: CalloutProps): React.ReactElement;
export declare function ProgressBar(p: ProgressBarProps): React.ReactElement;
export declare function Tabs(p: TabsProps): React.ReactElement;
export declare function TopBar(p: TopBarProps): React.ReactElement;
export declare function SideNav(p: SideNavProps): React.ReactElement;
export declare function Breadcrumbs(p: BreadcrumbsProps): React.ReactElement;
export declare function Dialog(p: DialogProps): React.ReactElement | null;
export declare function Toast(p: ToastProps): React.ReactElement;
export declare function Spinner(p: SpinnerProps): React.ReactElement;
export declare function Skeleton(p: SkeletonProps): React.ReactElement;
export declare function EmptyState(p: EmptyStateProps): React.ReactElement;
export declare function HexTile(p: HexTileProps): React.ReactElement;
export declare function HexMap(p: HexMapProps): React.ReactElement;
export declare function Legend(p: LegendProps): React.ReactElement;
export declare function ScaleLegend(p: ScaleLegendProps): React.ReactElement;
export declare function GenerationMix(p: GenerationMixProps): React.ReactElement;
export declare function MeritOrder(p: MeritOrderProps): React.ReactElement;
export declare function TimeSeries(p: TimeSeriesProps): React.ReactElement;
export declare function Sparkline(p: SparklineProps): React.ReactElement;
export declare function FrequencyGauge(p: FrequencyGaugeProps): React.ReactElement;
export declare function YieldStrip(p: YieldStripProps): React.ReactElement;
export declare function Pathway(p: PathwayProps): React.ReactElement;

declare global {
  interface Window {
    Gridline: {
      Icon: typeof Icon; Button: typeof Button; IconButton: typeof IconButton; TextField: typeof TextField; Select: typeof Select; Checkbox: typeof Checkbox; RadioGroup: typeof RadioGroup; Switch: typeof Switch; SegmentedControl: typeof SegmentedControl; Slider: typeof Slider;
      Num: typeof Num; Badge: typeof Badge; Card: typeof Card; Stat: typeof Stat; DataTable: typeof DataTable; Tooltip: typeof Tooltip; Callout: typeof Callout; ProgressBar: typeof ProgressBar; Tabs: typeof Tabs;
      TopBar: typeof TopBar; SideNav: typeof SideNav; Breadcrumbs: typeof Breadcrumbs; Dialog: typeof Dialog; Toast: typeof Toast; Spinner: typeof Spinner; Skeleton: typeof Skeleton; EmptyState: typeof EmptyState;
      HexTile: typeof HexTile; HexMap: typeof HexMap; Legend: typeof Legend; ScaleLegend: typeof ScaleLegend; GenerationMix: typeof GenerationMix; MeritOrder: typeof MeritOrder; TimeSeries: typeof TimeSeries; Sparkline: typeof Sparkline; FrequencyGauge: typeof FrequencyGauge; YieldStrip: typeof YieldStrip; Pathway: typeof Pathway;
      /** Icon names available to Icon. */ icons: string[];
      /** Canonical fuel order: stacks, legends and tables follow it. */ fuels: Fuel[];
      fuelLabel: Record<Fuel, string>;
      scales: Record<ScaleName, { token: (v: number, o?: { avg?: number }) => string; label: string; steps: { token: string; label: string }[] }>;
      hex: { path(cx: number, cy: number, width: number): string; points(cx: number, cy: number, width: number): [number, number][]; offsetToPixel(col: number, row: number, width: number): [number, number] };
      data: { dnoRegions: { id: string; mpan: number; code: string; name: string; col: number; row: number }[]; dnoCells(values?: Record<string, number>): HexCell[]; demoCarbon: Record<string, number> };
      util: { spTime(sp: number): string; format(v: number, digits?: number): string };
    };
  }
}
