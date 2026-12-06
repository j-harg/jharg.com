// Typed access to the Gridline design system (vendored in vendor/gridline/, refreshed with
// `npm run sync-gridline`). Import components from here, never from window.
import "./react-global";
import "../../../vendor/gridline/tokens/build/tokens.css";
import "../../../vendor/gridline/dist/gridline.css";
import "../../../vendor/gridline/dist/gridline.js";

export const G = window.Gridline;

export const {
  Badge, Breadcrumbs, Button, Callout, Card, Checkbox, DataTable, EmptyState, HexMap, Icon, Legend, Num, ScaleLegend,
  SegmentedControl, Select, Skeleton, Slider, Spinner, Stat, Switch, Tabs, TextField, Tooltip,
} = G;
