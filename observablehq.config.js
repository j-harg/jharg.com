// Observable Framework now builds only the energy articles, under /energy/<piece>/.
// Everything else (home, /energy/ landing, /cx/) is the React app in app/.
// The articles move into the app one at a time; delete this file when the last one has.

export default {
  root: "src",
  title: "jharg · energy",

  head: `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 22 24%27%3E%3Cpath d=%27M11 0l11 6v12l-11 6L0 18V6z%27 fill=%27%232b3fd6%27/%3E%3C/svg%3E" type="image/svg+xml">
<script data-goatcounter="https://jharg.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`,

  // Blueprint theme — overrides Framework variables + sets type/colour
  style: "theme.css",

  // Links back into the app (Framework's sidebar only accepts its own pages)
  header: `<nav class="jh-appnav"><a href="/">jharg</a><a href="/energy/">Energy</a><a href="/cx/">Cyclocross</a></nav>`,

  pages: [
    {
      name: "Energy",
      open: true,
      pages: [
        {name: "Electricity pricing: overview", path: "/energy/electricity-pricing/"},
        {name: "DUoS: Distribution charges", path: "/energy/duos/"},
        {name: "TNUoS: Transmission charges", path: "/energy/tnuos/"},
        {name: "AAHEDC: High-cost distribution", path: "/energy/aahedc/"},
      ]
    }
  ],

  footer: "jharg.com",
};
