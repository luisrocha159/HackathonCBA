import { useEffect, useState } from "react";
import { Check, Circle, Maximize2, Minimize2, TrendingUp } from "lucide-react";
import { Admin } from "./admin";
import { Cash, Kitchen } from "./operations";
import { messages } from "./messages";
import type { State, Lang } from "./types";
export function Command(props: {
  state: State;
  lang: Lang;
  mutate: (path: string, body?: object) => Promise<any>;
}) {
  const { state, lang, mutate } = props,
    m = messages[lang],
    [full, setFull] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const checks = [
    [
      m.meat,
      "440 g",
      state.ingredients.find((i) => i.id === "INS-01")?.stock === 440,
    ],
    [
      m.orange,
      "500 g",
      state.ingredients.find((i) => i.id === "INS-11")?.stock === 500,
    ],
    [
      m.boxes,
      "92",
      state.ingredients.find((i) => i.id === "INS-13")?.stock === 92,
    ],
    [m.sales, lang === "es" ? "Bs 504,00" : "Bs 504.00", state.summary.sales === 504],
  ] as const;
  const raised =
    state.ingredients.find((i) => i.id === "INS-01")?.unitCost === 0.056;
  return (
    <section className="command">
      <header className="cmd-title">
        <h1>{m.command}</h1>
        <button
          className="plain-btn"
          onClick={async () => {
            try {
              if (full) await document.exitFullscreen();
              else await document.documentElement.requestFullscreen();
            } catch {
              setError(m.failed);
            }
          }}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
          {full ? m.exitFull : m.full}
        </button>
      </header>
      <div className="scenario-strip" aria-label={m.check}>
        {checks.map(([label, target, ok]) => (
          <span key={label} data-met={ok}>
            {ok ? <Check size={17} /> : <Circle size={14} />} {label}{" "}
            <b>{target}</b>
          </span>
        ))}
        <button
          className="primary-btn"
          data-testid="command-price"
          disabled={raised || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await mutate("/api/demo/price");
            } catch (e) {
              setError(e instanceof Error ? e.message : m.failed);
            } finally {
              setBusy(false);
            }
          }}
        >
          <TrendingUp size={17} />
          {raised ? m.applied : m.price}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="cmd-grid">
        <article>
          <Cash {...props} compact />
        </article>
        <article>
          <Kitchen {...props} area="Cocina" compact />
        </article>
        <article>
          <h2 className="cmd-admin-title">{m.admin}</h2>
          <Admin {...props} view="panel" compact />
        </article>
        <article>
          <Kitchen {...props} area="Barra" compact />
        </article>
      </div>
    </section>
  );
}
