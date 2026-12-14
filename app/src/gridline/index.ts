// Typed access to the Gridline design system's core (vendored in vendor/gridline/, refreshed with
// `npm run sync-gridline`). Import components from here, never from window; the domains' pieces from ./energy and ./sport.
import "./react-global";
import "../../../vendor/gridline/tokens/build/tokens.css";
import "../../../vendor/gridline/dist/gridline.css";
import "../../../vendor/gridline/dist/gridline.js";

export const G = window.Gridline;

export const {
  Badge, Breadcrumbs, Button, Callout, Card, Checkbox, DataTable, EmptyState, Icon, Legend, Num, ScaleLegend,
  SegmentedControl, Select, Skeleton, Slider, Spinner, StackCell, StackGroup, StackRow, StackTable, StackTh, Stat, Switch, Tabs,
  TextField, Tooltip,
} = G;
