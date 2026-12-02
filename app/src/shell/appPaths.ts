import {ENERGY_PIECES} from "../domains/energy/pieces";

// Paths the React app renders. Anything else on this origin (energy articles still on Observable
// Framework, static files) needs a full page load.
const ported = ENERGY_PIECES.filter((p) => !p.legacy).map((p) => p.path.replace(/^\/energy\/|\/$/g, ""));
const APP_PATH = new RegExp(`^/(?:$|cx(?:/|$)|energy/?$|energy/(?:${ported.join("|") || "-"})/?$)`);

export const isAppPath = (pathname: string) => APP_PATH.test(pathname);
