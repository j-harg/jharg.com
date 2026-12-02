import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {fileURLToPath} from "node:url";

// The React app lives in app/. Static files with stable URLs (cx data, the ICS feed) live in
// public/ and are served as-is.

export default defineConfig({
  root: "app",
  publicDir: "../public",
  plugins: [react()],
  resolve: {
    // Energy data written by ../uk-pricing-model, bundled into the app at build time
    alias: {"@energy-data": fileURLToPath(new URL("./src/data", import.meta.url))},
  },
  build: {outDir: "../dist", emptyOutDir: true},
  server: {port: 3000},
});
