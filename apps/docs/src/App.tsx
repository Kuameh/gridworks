import { Columns, Github, Moon, Sun } from "@coolicons/react";
import { type ComponentType, useEffect, useState, useSyncExternalStore } from "react";
import { version } from "../../../packages/react/package.json";
import { ApiPage } from "./pages/api";
import { ContributingPage } from "./pages/contributing";
import { DataTablePage } from "./pages/data-table";
import { ExportPage } from "./pages/export";
import { GettingStartedPage } from "./pages/getting-started";
import { KeyboardPage } from "./pages/keyboard";
import { ServerModePage } from "./pages/server-mode";
import { ThemingPage } from "./pages/theming";
import { ViewsPage } from "./pages/views";
import { VirtualPage } from "./pages/virtual";

type Route = { path: string; title: string; group: string; Page: ComponentType };

const ROUTES: Route[] = [
  { path: "", title: "Getting started", group: "Start", Page: GettingStartedPage },
  { path: "theming", title: "Theming", group: "Start", Page: ThemingPage },
  { path: "data-table", title: "DataTable", group: "Components", Page: DataTablePage },
  { path: "keyboard", title: "Keyboard and screen readers", group: "Components", Page: KeyboardPage },
  { path: "views", title: "Saved views", group: "Components", Page: ViewsPage },
  { path: "export", title: "Export and import", group: "Components", Page: ExportPage },
  { path: "server", title: "Server mode", group: "Components", Page: ServerModePage },
  { path: "virtual", title: "100,000 rows", group: "Components", Page: VirtualPage },
  { path: "api", title: "API reference", group: "Reference", Page: ApiPage },
  { path: "contributing", title: "Adding a component", group: "Reference", Page: ContributingPage },
];

const readHash = () => window.location.hash.replace(/^#\/?/, "").split("?")[0] ?? "";
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

type Theme = "auto" | "light" | "dark";
function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const t = document.documentElement.dataset.theme;
    return t === "light" || t === "dark" ? t : "auto";
  });
  useEffect(() => {
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    try {
      if (theme === "auto") localStorage.removeItem("gridworks-docs:theme");
      else localStorage.setItem("gridworks-docs:theme", theme);
    } catch {
      // The choice lasts for this visit only.
    }
  }, [theme]);
  return [theme, setTheme];
}

export function App() {
  const path = useSyncExternalStore(subscribeHash, readHash, () => "");
  const route = ROUTES.find((r) => r.path === path) ?? (ROUTES[0] as Route);
  const [theme, setTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the menu and starts at the top
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
    document.title = route.path ? `${route.title} · Gridworks` : "Gridworks";
  }, [route.path]);
  const groups = [...new Set(ROUTES.map((r) => r.group))];
  const { Page } = route;

  return (
    <div className="doc-shell">
      <a className="doc-skip" href="#main">
        Skip to content
      </a>
      <header className="doc-topbar">
        <a className="doc-brand" href="#/">
          <Columns aria-hidden="true" />
          Gridworks
        </a>
        <span className="doc-version">{version.split(".").slice(0, 2).join(".")}</span>
        <span className="doc-topbar-spacer" />
        <fieldset className="doc-theme" aria-label="Colour theme">
          {(
            [
              ["auto", "Auto"],
              ["light", "Light"],
              ["dark", "Dark"],
            ] as const
          ).map(([t, label]) => (
            <label key={t} data-checked={theme === t || undefined}>
              <input type="radio" name="theme" value={t} checked={theme === t} onChange={() => setTheme(t)} />
              {t === "light" ? <Sun aria-hidden="true" /> : t === "dark" ? <Moon aria-hidden="true" /> : null}
              <span className={t === "auto" ? undefined : "doc-theme-label"}>{label}</span>
            </label>
          ))}
        </fieldset>
        <a
          className="doc-icon-link"
          href="https://github.com/Kuameh/gridworks"
          aria-label="Gridworks on GitHub"
        >
          <Github aria-hidden="true" />
        </a>
        <button
          type="button"
          className="gw-button doc-menu-button"
          aria-expanded={menuOpen}
          aria-controls="doc-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          Menu
        </button>
      </header>
      <div className="doc-body">
        <nav id="doc-nav" className="doc-nav" data-open={menuOpen || undefined} aria-label="Docs">
          {groups.map((g) => (
            <div key={g} className="doc-nav-group">
              <p className="doc-nav-heading">{g}</p>
              <ul>
                {ROUTES.filter((r) => r.group === g).map((r) => (
                  <li key={r.path}>
                    <a href={`#/${r.path}`} aria-current={r === route ? "page" : undefined}>
                      {r.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <main id="main" className="doc-main" tabIndex={-1}>
          <Page />
        </main>
      </div>
    </div>
  );
}
