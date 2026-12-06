import * as G from './index';
export declare const gridline: {
    Icon: typeof G.Icon;
    Button: typeof G.Button;
    IconButton: typeof G.IconButton;
    TextField: typeof G.TextField;
    Select: typeof G.Select;
    Checkbox: typeof G.Checkbox;
    RadioGroup: typeof G.RadioGroup;
    Switch: typeof G.Switch;
    SegmentedControl: typeof G.SegmentedControl;
    Slider: typeof G.Slider;
    Num: typeof G.Num;
    Badge: typeof G.Badge;
    Card: typeof G.Card;
    Stat: typeof G.Stat;
    DataTable: typeof G.DataTable;
    Tooltip: typeof G.Tooltip;
    Callout: typeof G.Callout;
    ProgressBar: typeof G.ProgressBar;
    Tabs: typeof G.Tabs;
    TopBar: typeof G.TopBar;
    SideNav: typeof G.SideNav;
    Breadcrumbs: typeof G.Breadcrumbs;
    Dialog: typeof G.Dialog;
    Toast: typeof G.Toast;
    Spinner: typeof G.Spinner;
    Skeleton: typeof G.Skeleton;
    EmptyState: typeof G.EmptyState;
    HexTile: typeof G.HexTile;
    HexMap: typeof G.HexMap;
    Legend: typeof G.Legend;
    ScaleLegend: typeof G.ScaleLegend;
    GenerationMix: typeof G.GenerationMix;
    MeritOrder: typeof G.MeritOrder;
    TimeSeries: typeof G.TimeSeries;
    Sparkline: typeof G.Sparkline;
    FrequencyGauge: typeof G.FrequencyGauge;
    YieldStrip: typeof G.YieldStrip;
    Pathway: typeof G.Pathway;
    Wordmark: typeof G.Wordmark;
    Delta: typeof G.Delta;
    /** Icon names available to Icon. */
    icons: string[];
    /** Canonical fuel order: stacks, legends and tables follow it. */
    fuels: G.Fuel[];
    fuelLabel: Record<G.Fuel, string>;
    scales: Record<G.ScaleName, G.Scale>;
    hex: {
        path: typeof G.hexPath;
        points: typeof G.hexPoints;
        offsetToPixel: typeof G.offsetToPixel;
    };
    data: {
        dnoRegions: {
            id: string;
            mpan: number;
            code: string;
            name: string;
            col: number;
            row: number;
        }[];
        dnoCells: typeof G.dnoCells;
        demoCarbon: Record<string, number>;
    };
    util: {
        spTime: typeof G.spTime;
        format: typeof G.fmt;
    };
};
export type GridlineGlobal = typeof gridline;
