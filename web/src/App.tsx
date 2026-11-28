import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  LayoutDashboard,
  ChefHat,
  CupSoda,
  ReceiptText,
  Warehouse,
  ChartNoAxesCombined,
  Sprout,
  PanelsTopLeft,
  Presentation,
  LogOut,
  Menu,
  ChevronRight,
  Radio,
  WifiOff,
  X,
} from "lucide-react";
import { Brand, Languages, Login } from "./Login";
import { messages } from "./messages";
import { useRestaurant } from "./useRestaurant";
import type { Lang, Role } from "./types";
const Admin = lazy(() => import("./admin").then((m) => ({ default: m.Admin })));
const Cash = lazy(() =>
  import("./operations").then((m) => ({ default: m.Cash })),
);
const Kitchen = lazy(() =>
  import("./operations").then((m) => ({ default: m.Kitchen })),
);
const Command = lazy(() =>
  import("./Command").then((m) => ({ default: m.Command })),
);
const icons = {
  panel: LayoutDashboard,
  cash: ReceiptText,
  kitchen: ChefHat,
  bar: CupSoda,
  inventory: Warehouse,
  costs: ChartNoAxesCombined,
  intelligence: Sprout,
  command: PanelsTopLeft,
  demo: Presentation,
};
type View = keyof typeof icons;
const pages: Record<Role, View[]> = {
  admin: Object.keys(icons) as View[],
  caja: ["cash"],
  cocina: ["kitchen"],
  barra: ["bar"],
};
export default function App() {
  const api = useRestaurant(),
    [lang, setLanguage] = useState<Lang>(() =>
      localStorage.getItem("valle-lang") === "en" ? "en" : "es",
    ),
    [hash, setHash] = useState(location.hash.slice(1)),
    [menu, setMenu] = useState(false),
    [error, setError] = useState("");
  const rail = useRef<HTMLElement>(null),
    menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    rail.current?.querySelector<HTMLElement>("a[aria-current]")?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [menu]);
  const m = messages[lang],
    role = api.user?.role,
    allowed = role ? pages[role] : [],
    view = allowed.includes(hash as View) ? (hash as View) : allowed[0];
  useEffect(() => {
    const route = () => {
      setHash(location.hash.slice(1));
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (value: Lang) => {
    localStorage.setItem("valle-lang", value);
    setLanguage(value);
  };
  const loading = (
    <p className="loading" role="status">
      {m.loading}
    </p>
  );
  const notice = api.offline ? (
    <div className="network" role="alert">
      <WifiOff size={20} />
      {m.offline}
      <button onClick={() => void api.retry().catch(() => {})}>
        {m.retry}
      </button>
    </div>
  ) : null;
  if (api.boot) return loading;
  if (!role)
    return (
      <>
        {notice}
        <Login {...{ lang, setLang }} login={api.login} />
      </>
    );
  const content = api.state && { state: api.state, lang, mutate: api.mutate };
  const expanded = view === "command";
  const dark = view === "kitchen" || view === "bar";
  return (
    <div
      className={
        "workspace" +
        (expanded ? " is-command" : "") +
        (dark ? " dark-station" : "")
      }
    >
      <a
        className="skip"
        href="#work"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("work")?.focus();
        }}
      >
        {m.skip}
      </a>
      {menu && (
        <button
          aria-label={m.close}
          className="nav-shade"
          onClick={() => {
            setMenu(false);
            menuButton.current?.focus();
          }}
        />
      )}
      <aside ref={rail} className={"rail" + (menu ? " opened" : "")}>
        <Brand lang={lang} />
        <nav aria-label={m.menu}>
          {allowed.map((id) => {
            const Icon = icons[id];
            return (
              <a
                key={id}
                href={"#" + id}
                data-nav={id}
                aria-current={view === id ? "page" : undefined}
                onClick={() => setMenu(false)}
                title={m[id]}
              >
                <Icon size={21} />
                <span>{m[id]}</span>
              </a>
            );
          })}
        </nav>
        <div className="rail-foot">
          <div className="user-badge">{role.slice(0, 2).toUpperCase()}</div>
          <strong>{m[role]}</strong>
          <button
            title={m.logout}
            aria-label={m.logout}
            onClick={() => void api.logout().catch(() => setError(m.failed))}
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topline">
          <button
            ref={menuButton}
            className="show-menu"
            aria-label={m.menu}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div className="crumb">
            <span>El Valle</span>
            <ChevronRight size={16} />
            <b>{m[view]}</b>
          </div>
          <div className="top-end">
            {api.state && (
              <time dateTime={api.state.businessDay}>
                {new Intl.DateTimeFormat(lang === "es" ? "es-BO" : "en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "America/La_Paz",
                }).format(new Date(api.state.businessDay + "T12:00:00-04:00"))}
              </time>
            )}
            <span className="connection">
              <Radio size={15} />
              {api.offline ? m.retry : m.live}
            </span>
            <Languages {...{ lang, setLang }} />
          </div>
        </header>
        {notice}
        {error && <p role="alert">{error}</p>}
        <main id="work" tabIndex={-1}>
          <Suspense fallback={loading}>
            {!content ? (
              loading
            ) : view === "command" ? (
              <Command {...content} />
            ) : view === "cash" ? (
              <Cash {...content} />
            ) : view === "kitchen" || view === "bar" ? (
              <Kitchen
                key={view}
                {...content}
                area={view === "kitchen" ? "Cocina" : "Barra"}
              />
            ) : (
              <Admin key={view} {...content} view={view} />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
