// `npm run dev`: the React app on :3000, with Observable's preview (energy articles) on :3001
// behind it. Vite proxies /energy/<piece>/ to Observable, so use http://localhost:3000 for both.
import {spawn} from "node:child_process";

const run = (script) => spawn("npm", ["run", "--silent", script], {stdio: "inherit"});
const procs = [run("dev:energy"), run("dev:app")];
const stop = () => procs.forEach((p) => p.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
procs.forEach((p) => p.on("exit", (code) => { stop(); process.exitCode = code ?? 0; }));
