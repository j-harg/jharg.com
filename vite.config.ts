import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {fileURLToPath} from "node:url";

// The React app lives in app/. Static files with stable URLs (cx data, the ICS feed) live in
// public/ and are served as-is. Observable Framework builds the energy articles into dist/
// first, so Vite must not empty it.
const ENERGY_DEV = "http://127.0.0.1:3001"; // `npm run dev:energy` (observable preview)
// Energy articles already ported into the app; the rest are still Observable pages.
const PORTED = ["duos", "tnuos", "aahedc", "electricity-pricing"];

export default defineConfig({
  root: "app",
  publicDir: "../public",
  plugins: [react()],
  resolve: {
    // Energy data written by ../uk-pricing-model, bundled into the app at build time
    alias: {"@energy-data": fileURLToPath(new URL("./src/data", import.meta.url))},
  },
  build: {outDir: "../dist", emptyOutDir: false},
  server: {
    port: 3000,
    // In dev, hand the not-yet-ported energy articles to Observable's preview server.
    proxy: {
      [`^/energy/(?!(?:${PORTED.join("|")})(?:/|$)).+`]: {target: ENERGY_DEV},
      "^/_(observablehq|file|npm|import|node)/": {target: ENERGY_DEV, ws: true},
    },
  },
});
