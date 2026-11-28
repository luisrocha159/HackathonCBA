import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  lazy,
  Suspense,
} from "react";
import {
  LayoutDashboard,
  ChefHat,
  CupSoda,
  ReceiptText,
  Warehouse,
  ChartNoAxesCombined,
  Sprout,
  PanelsTopLeft,
  LogOut,
  Menu,
  ChevronRight,
  Radio,
  WifiOff,
  X,
} from "lucide-react";
import { Brand, Languages, Login } from "./Login";
import { UpdateNotice } from "./UpdateNotice";
import { OfflineQueue } from "./OfflineQueue";
import { dateLabel } from "./i18n";
import { apiMessage } from "./errors";
import "./data/connection.css";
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
  const rail = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (menu) {
      const nav = rail.current?.querySelector("nav");
      nav?.scrollTo(0, 0);
      nav?.querySelector("a")?.focus({ preventScroll: true });
    } else if (opener.current) {
      // Si cambió el tamaño con el menú abierto, devolver el foco al control visible.
      const target = opener.current.getClientRects().length
        ? opener.current
        : document.querySelector<HTMLButtonElement>(
            window.matchMedia("(max-width: 760px)").matches
              ? ".show-menu"
              : ".rail-toggle",
          );
      target?.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [menu]);
  function toggleMenu(button: HTMLButtonElement) {
    if (!menu) opener.current = button;
    setMenu(!menu);
  }
  const m = messages[lang],
    role = api.user?.role,
    allowed = role ? pages[role] : [];
  const inventoryTab =
    hash === "inventory/moves"
      ? "moves"
      : hash === "inventory/purchases"
        ? "purchases"
        : hash === "inventory/waste"
          ? "waste"
          : undefined;
  const requested = inventoryTab ? "inventory" : (hash as View);
  const view = allowed.includes(requested) ? requested : allowed[0];
  useEffect(() => {
    const route = (event?: HashChangeEvent) => {
      if (location.hash === "#demo") {
        history.replaceState(history.state, "", "#panel");
      }
      setHash(location.hash.slice(1));
      setMenu(false);
      const previousPage = event && new URL(event.oldURL).hash.split("/")[0];
      const currentPage = location.hash.split("/")[0];
      if (previousPage !== "#inventory" || currentPage !== "#inventory") {
        window.scrollTo(0, 0);
      }
    };
    if (location.hash === "#demo") route();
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
    <div className="network" role="alert" data-testid="offline-notice">
      <WifiOff size={20} />
      <span className="network-message grid min-w-0 gap-1">
        <strong>
          {m.offline}
          {api.savedAt
            ? " · " +
              m.offlineTime +
              " " +
              dateLabel(lang, new Date(api.savedAt).toISOString(), true)
            : ""}
        </strong>
        <small>{api.state ? m.offlineInfo : m.queueMissing}</small>
      </span>
      <button className="ui-button" onClick={() => void api.retry().catch(() => {})}>
        {m.retry}
      </button>
    </div>
  ) : null;
  if (api.boot) return loading;
  if (!role)
    return (
      <>
        <UpdateNotice lang={lang} />
        {notice}
        {api.problem && (
          <p role="alert">
            {apiMessage(api.problem, lang)}{" "}
            <button className="ui-button" onClick={() => void api.retry()}>{m.retry}</button>
          </p>
        )}
        <Login {...{ lang, setLang }} login={api.login} offline={api.offline} />
      </>
    );
  const content = api.state && {
    state: api.state,
    lang,
    actions: api.actions,
    offline: api.offline,
  };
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
        inert={menu}
        href="#work"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("work")?.focus();
        }}
      >
        {m.skip}
      </a>
      {menu && (
        <div
          aria-hidden="true"
          className="nav-shade"
          onClick={() => setMenu(false)}
        />
      )}
      <aside
        id="side-menu"
        ref={rail}
        className={"rail" + (menu ? " opened" : "")}
        role={menu ? "dialog" : undefined}
        aria-modal={menu || undefined}
        aria-label={m.menu}
        onKeyDown={(event) => {
          if (!menu) return;
          if (event.key === "Escape") {
            event.preventDefault();
            setMenu(false);
          } else if (event.key === "Tab") {
            const buttons =
              event.currentTarget.querySelectorAll<HTMLElement>(
                "button, a[href]",
              );
            const first = buttons[0],
              last = buttons[buttons.length - 1];
            if (event.shiftKey && event.target === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && event.target === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <div className="rail-head">
          <div role="img" aria-label="El Valle">
            <Brand lang={lang} />
          </div>
          <button
            className="ui-button ui-icon rail-control rail-toggle"
            aria-controls="side-menu"
            aria-expanded={menu}
            aria-label={menu ? m.closeMenu : m.openMenu}
            onClick={(e) => toggleMenu(e.currentTarget)}
          >
            {menu ? <X /> : <Menu />}
            {!menu && (
              <span className="rail-label" aria-hidden="true">
                {m.openMenu}
              </span>
            )}
          </button>
        </div>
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
                aria-label={m[id]}
              >
                <Icon size={21} />
                <span className="rail-label">{m[id]}</span>
              </a>
            );
          })}
        </nav>
        <div className="rail-foot">
          <div className="user-badge">{role.slice(0, 2).toUpperCase()}</div>
          <strong>{m[role]}</strong>
          <button
            className="ui-button ui-icon rail-control"
            aria-label={m.logout}
            onClick={() =>
              void api
                .logout()
                .then(() => setMenu(false))
                .catch(() => setError(m.failed))
            }
          >
            <LogOut size={19} />
            <span className="rail-label">{m.logout}</span>
          </button>
        </div>
      </aside>
      <div className="workspace-body" inert={menu}>
        <header className="topline">
          <button
            className="ui-button ui-icon show-menu"
            aria-label={menu ? m.closeMenu : m.openMenu}
            aria-controls="side-menu"
            aria-expanded={menu}
            onClick={(e) => toggleMenu(e.currentTarget)}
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
                {dateLabel(lang, api.state.businessDay)}
              </time>
            )}
            <span className="connection">
              <Radio size={15} />
              {api.offline ? m.offline : m.live}
            </span>
            <Languages {...{ lang, setLang }} />
          </div>
        </header>
        <UpdateNotice lang={lang} />
        {notice}
        {(role === "admin" || role === "caja") && (
          <OfflineQueue
            queue={api.queue}
            lang={lang}
            offline={api.offline}
            decide={api.decide}
          />
        )}
        {api.problem && <p role="alert">{apiMessage(api.problem, lang)}</p>}
        {error && <p role="alert">{m.failed}</p>}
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
              <Admin
                key={view}
                {...content}
                view={view}
                inventoryTab={inventoryTab}
              />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
