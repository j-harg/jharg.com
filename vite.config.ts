import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";

// The React app lives in app/. Static files with stable URLs (cx data, the ICS feed) live in
// public/ and are served as-is. Observable Framework builds the energy articles into dist/
// first, so Vite must not empty it.
const ENERGY_DEV = "http://127.0.0.1:3001"; // `npm run dev:energy` (observable preview)

export default defineConfig({
  root: "app",
  publicDir: "../public",
  plugins: [react()],
  build: {outDir: "../dist", emptyOutDir: false},
  server: {
    port: 3000,
    // In dev, hand the not-yet-ported energy articles to Observable's preview server.
    proxy: {
      "^/energy/.+": {target: ENERGY_DEV},
      "^/_(observablehq|file|npm|import|node)/": {target: ENERGY_DEV, ws: true},
    },
  },
});
