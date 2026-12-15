import "./gridline"; // design system first: tokens, component CSS, window.Gridline
import {lazy, StrictMode, Suspense, type ReactNode} from "react";
import {createRoot} from "react-dom/client";
import {BrowserRouter, Route, Routes} from "react-router";
import {Layout} from "./shell/Layout";
import {NotFound} from "./shell/NotFound";
import {PrivacyPage} from "./shell/PrivacyPage";
import {Home} from "./home/Home";
import {EnergyHome} from "./domains/energy/EnergyHome";
import {PageLoading} from "./lib/PageLoading";
import {startAnalytics} from "./lib/analytics";

// Sections load on demand, so the home page doesn't download Plot.
const CalendarPage = lazy(() => import("./domains/cx/CalendarPage").then((m) => ({default: m.CalendarPage})));
const StatsPage = lazy(() => import("./domains/cx/StatsPage").then((m) => ({default: m.StatsPage})));
const ResultsPage = lazy(() => import("./domains/cx/ResultsPage").then((m) => ({default: m.ResultsPage})));
const RoadHome = lazy(() => import("./domains/road/RoadHome").then((m) => ({default: m.RoadHome})));
const RiderPage = lazy(() => import("./domains/road/RiderPage").then((m) => ({default: m.RiderPage})));
const RacesPage = lazy(() => import("./domains/road/RacesPage").then((m) => ({default: m.RacesPage})));
const RacePage = lazy(() => import("./domains/road/RacePage").then((m) => ({default: m.RacePage})));
const EditionPage = lazy(() => import("./domains/road/EditionPage").then((m) => ({default: m.EditionPage})));
// /riders/<id>/ has everyone who has raced cyclocross, with their road results; /road/riders/<id>/ the rest (riders/SPEC.md)
const JoinedRiderPage = lazy(() => import("./domains/riders/RiderPage").then((m) => ({default: m.RiderPage})));
const RidersHome = lazy(() => import("./domains/riders/RidersHome").then((m) => ({default: m.RidersHome})));
const DuosPage = lazy(() => import("./domains/energy/duos/DuosPage").then((m) => ({default: m.DuosPage})));
const TnuosPage = lazy(() => import("./domains/energy/tnuos/TnuosPage").then((m) => ({default: m.TnuosPage})));
const AahedcPage = lazy(() => import("./domains/energy/aahedc/AahedcPage").then((m) => ({default: m.AahedcPage})));
const PricingPage = lazy(() => import("./domains/energy/pricing/PricingPage").then((m) => ({default: m.PricingPage})));
const page = (el: ReactNode) => <Suspense fallback={<PageLoading />}>{el}</Suspense>;

// Every route here also needs a static HTML file at build time: see scripts/postbuild.mjs.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="energy" element={<EnergyHome />} />
          <Route path="energy/duos" element={page(<DuosPage />)} />
          <Route path="energy/tnuos" element={page(<TnuosPage />)} />
          <Route path="energy/aahedc" element={page(<AahedcPage />)} />
          <Route path="energy/electricity-pricing" element={page(<PricingPage />)} />
          <Route path="cx" element={page(<CalendarPage />)} />
          <Route path="cx/results/:race" element={page(<ResultsPage />)} />
          <Route path="cx/stats" element={page(<StatsPage />)} />
          <Route path="cx/:season" element={page(<CalendarPage />)} />
          <Route path="road" element={page(<RoadHome />)} />
          <Route path="road/races" element={page(<RacesPage />)} />
          <Route path="road/races/:race" element={page(<RacePage />)} />
          <Route path="road/races/:race/:year" element={page(<EditionPage />)} />
          <Route path="road/races/:race/:year/:stage" element={page(<EditionPage />)} />
          <Route path="road/riders/:rider" element={page(<RiderPage />)} />
          <Route path="road/:year" element={page(<RoadHome />)} />
          <Route path="riders" element={page(<RidersHome />)} />
          <Route path="riders/:rider" element={page(<JoinedRiderPage />)} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

startAnalytics();
