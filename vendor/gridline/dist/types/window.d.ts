import * as C from './index';
import * as E from './energy/index';
import * as S from './sport/index';
export declare const gridline: {
    Icon: typeof C.Icon;
    Button: typeof C.Button;
    IconButton: typeof C.IconButton;
    TextField: typeof C.TextField;
    Select: typeof C.Select;
    Checkbox: typeof C.Checkbox;
    RadioGroup: typeof C.RadioGroup;
    Switch: typeof C.Switch;
    SegmentedControl: typeof C.SegmentedControl;
    Slider: typeof C.Slider;
    Num: typeof C.Num;
    Badge: typeof C.Badge;
    Card: typeof C.Card;
    Stat: typeof C.Stat;
    DataTable: typeof C.DataTable;
    StackTable: typeof C.StackTable;
    StackTh: typeof C.StackTh;
    StackRow: typeof C.StackRow;
    StackCell: typeof C.StackCell;
    StackGroup: typeof C.StackGroup;
    Tooltip: typeof C.Tooltip;
    Callout: typeof C.Callout;
    ProgressBar: typeof C.ProgressBar;
    Tabs: typeof C.Tabs;
    TopBar: typeof C.TopBar;
    SideNav: typeof C.SideNav;
    Breadcrumbs: typeof C.Breadcrumbs;
    Dialog: typeof C.Dialog;
    Toast: typeof C.Toast;
    Spinner: typeof C.Spinner;
    Skeleton: typeof C.Skeleton;
    EmptyState: typeof C.EmptyState;
    HexTile: typeof E.HexTile;
    HexMap: typeof E.HexMap;
    Legend: typeof C.Legend;
    ScaleLegend: typeof C.ScaleLegend;
    GenerationMix: typeof E.GenerationMix;
    MeritOrder: typeof E.MeritOrder;
    TimeSeries: typeof C.TimeSeries;
    Sparkline: typeof C.Sparkline;
    FrequencyGauge: typeof E.FrequencyGauge;
    YieldStrip: typeof E.YieldStrip;
    Pathway: typeof E.Pathway;
    StageRibbon: typeof S.StageRibbon;
    Podium: typeof S.Podium;
    SeasonTimeline: typeof S.SeasonTimeline;
    HighlightLink: typeof S.HighlightLink;
    PlayIcon: typeof S.PlayIcon;
    Wordmark: typeof C.Wordmark;
    Delta: typeof C.Delta;
    /** Icon names available to Icon: the interface set, then the fuels. */
    icons: string[];
    addIcons: typeof C.addIcons;
    /** Canonical fuel order: stacks, legends and tables follow it. */
    fuels: E.Fuel[];
    fuelLabel: Record<E.Fuel, string>;
    /** A fuel as a Legend item. */
    fuelItem: typeof E.fuelItem;
    scales: Record<E.ScaleName, E.Scale>;
    hex: {
        path: typeof C.hexPath;
        points: typeof C.hexPoints;
        offsetToPixel: typeof C.offsetToPixel;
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
        dnoCells: typeof E.dnoCells;
        demoCarbon: Record<string, number>;
    };
    sport: {
        terrainLabel: Record<S.Terrain, string>;
        stageShort: typeof S.stageShort;
        runtime: typeof S.runtime;
        youtubeUrl: typeof S.youtubeUrl;
        youtubeThumb: typeof S.youtubeThumb;
    };
    util: {
        spTime: typeof C.spTime;
        format: typeof C.fmt;
    };
};
export type GridlineGlobal = typeof gridline;
