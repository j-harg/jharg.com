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

function ThemeSwitch() {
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
  return <div className="shell-theme">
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
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
    if (!isAppPath(a.pathname)) return;
    // a #link within this page: the browser scrolls to it
    if (a.hash && a.pathname === location.pathname && a.search === location.search) return;
    e.preventDefault();
    navigate(a.pathname + a.search + a.hash);
  };

  return <div className="shell" onClick={onClick}>
    <header className="gl-topbar shell-top">
      <Link to="/" className="gl-wordmark">
        <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true"><path d="M11 0l11 6v12l-11 6L0 18V6z" fill="var(--current)" /></svg>
        jharg
      </Link>
      <nav className="gl-topbar-nav" aria-label="Primary">
        {SECTIONS.map((s) => <NavLink key={s.path} to={s.path} className="gl-nav-item">{s.name}</NavLink>)}
      </nav>
      <div className="gl-topbar-spacer" />
      <ThemeSwitch />
    </header>
    <main className="shell-main">
      <Outlet />
    </main>
    <footer className="shell-foot caption">
      <span>jharg.com · This site uses anonymous, cookieless analytics.</span>
      <a className="gl-link" href="https://github.com/j-harg/jharg.com">Source on GitHub</a>
    </footer>
  </div>;
}
