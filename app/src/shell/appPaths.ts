// Paths the React app renders. Anything else on this origin (static files like the ICS feed) needs a full page load.
const APP_PATH = /^\/(?:$|cx(?:\/|$)|energy(?:\/|$)|road(?:\/|$)|riders(?:\/|$)|privacy(?:\/|$))/;

export const isAppPath = (pathname: string) => APP_PATH.test(pathname);
