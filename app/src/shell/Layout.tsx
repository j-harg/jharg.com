import {useEffect, useState, type MouseEvent} from "react";
import {Link, NavLink, Outlet, useLocation, useNavigate} from "react-router";
import {SegmentedControl} from "../gridline";
import {SECTIONS} from "../sections";
import {track} from "../lib/analytics";
import {isAppPath} from "./appPaths";
import "./shell.css";


type Theme = "auto" | "day" | "night";

function readTheme(): Theme {
  const t = document.documentElement.dataset.theme;
  return t === "day" || t === "night" ? t : "auto";
}

/** At the top on wide screens; in the footer on phones, where the top bar has no room (shell.css) */
function ThemeSwitch({className}: {className: string}) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const choose = (t: string) => {
    const next = t as Theme;
    setTheme(next);
    track("theme_changed", {theme: next});
    if (next === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    try {
      if (next === "auto") localStorage.removeItem("jharg-theme");
      else localStorage.setItem("jharg-theme", next);
    } catch { /* private window: the choice lasts for this page only */ }
  };
  return <div className={className}>
    <SegmentedControl label="Theme" value={theme} onChange={choose}
      options={[{value: "auto", label: "Auto"}, {value: "day", label: "Day"}, {value: "night", label: "Night"}]} />
  </div>;
}

export function Layout() {
  const navigate = useNavigate();
  const {pathname, hash} = useLocation();

  // New page: start at the top, or at its #anchor once the (lazy) page has rendered it.
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    let tries = 0, timer = 0;
    const find = () => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) el.scrollIntoView();
      else if (tries++ < 20) timer = window.setTimeout(find, 100);
    };
    find();
    return () => clearTimeout(timer);
  }, [pathname]);

  // Gridline components (Breadcrumbs, etc.) render plain <a href>. Route the in-app ones
  // through the router instead of reloading the page.
  const onClick = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
    if (!isAppPath(a.pathname)) return;
    // The page isn't reloaded, so a clicked link keeps focus, and any key pressed later (Space to scroll) would show
    // its focus ring. Let go of it, as a page load would. A keyboard Enter (detail 0) keeps focus where it is.
    if (e.detail > 0) a.blur();
    if (e.defaultPrevented) return;
    // a #link within this page: the browser scrolls to it
    if (a.hash && a.pathname === location.pathname && a.search === location.search) return;
    e.preventDefault();
    navigate(a.pathname + a.search + a.hash);
  };

  return <div className="shell" onClick={onClick}>
    <header className="gl-topbar shell-top">
      <Link to="/" className="gl-wordmark">
        {/* Gridline's mark (vendor/gridline/assets/logo/mark-solid.svg), drawn as its Wordmark does */}
        <svg width="24" height="24" viewBox="0 0 120 120" aria-hidden="true">
          <polygon points="60,4 108.5,32 108.5,88 60,116 11.5,88 11.5,32" fill="var(--current)" />
          <path d="M48 31V75L36 81.93 26 76.15M64 25V95M84 36.5V83.5M64 60H84" fill="none" stroke="var(--on-current)" strokeWidth={8.5} strokeLinejoin="miter" />
        </svg>
        jharg
      </Link>
      <nav className="gl-topbar-nav" aria-label="Primary">
        {SECTIONS.map((s) => <NavLink key={s.path} to={s.path} className="gl-nav-item">{s.name}</NavLink>)}
      </nav>
      <div className="gl-topbar-spacer" />
      <ThemeSwitch className="shell-theme" />
    </header>
    <main className="shell-main">
      <Outlet />
    </main>
    <footer className="shell-foot caption">
      <span>jharg.com · This site uses anonymous, cookieless analytics.</span>
      <span className="shell-foot-links"><a className="gl-link" href="/privacy/">Privacy and credits</a>
        <a className="gl-link" href="https://github.com/j-harg/jharg.com">Source on GitHub</a></span>
      <ThemeSwitch className="shell-theme-foot" />
    </footer>
  </div>;
}
