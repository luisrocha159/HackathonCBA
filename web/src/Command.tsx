import { useEffect, useState } from "react";
import { Check, Clock3, Maximize2, Minimize2, TrendingUp } from "lucide-react";
import { CommandPlan } from "./admin/PlanHeadlines";
import { Admin } from "./admin";
import { cash, number, pct, quantity } from "./i18n";
import { Cash, Kitchen } from "./operations";
import { messages } from "./messages";
import type { OperationProps } from "./operations/shared";
import type { Lang, State } from "./types";
import "./command.css";

function CommandTargets({ state, lang }: { state: State; lang: Lang }) {
  const m = messages[lang];
  const checks = [
    { label: m.meat, goal: 440, unit: "g", id: "INS-01" },
    { label: m.orange, goal: 500, unit: "g", id: "INS-11" },
    { label: m.boxes, goal: 92, unit: "unid", id: "INS-13" },
    { label: m.commandSodas, goal: 44, unit: "unid", id: "INS-12" },
    { label: m.sales, goal: 504, unit: "Bs" },
  ];
  return (
    <section className="cmd-targets" aria-labelledby="command-targets-title">
      <h2 id="command-targets-title">{m.commandGoals}</h2>
      <table className="cmd-target-table">
        <thead>
          <tr>
            <td />
            <th scope="col">{m.commandTarget}</th>
            <th scope="col">{m.commandActual}</th>
            <td />
          </tr>
        </thead>
        <tbody>
          {checks.map(({ label, goal, unit, id }) => {
            const actual = id
              ? state.ingredients.find((ingredient) => ingredient.id === id)
                  ?.stock
              : state.summary.sales;
            const met = goal === actual;
            const format = (value: number) =>
              unit === "Bs" ? cash(lang, value) : quantity(lang, value, unit);
            return (
              <tr key={label} data-met={met}>
                <th scope="row">{label}</th>
                <td>{format(goal)}</td>
                <td>{actual === undefined ? "—" : format(actual)}</td>
                <td>
                  <span className="cmd-target-status">
                    {met ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Clock3 aria-hidden="true" />
                    )}
                    <span className="sr-only">
                      {met ? m.commandMet : m.commandUnmet}
                    </span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function Command(props: OperationProps) {
  const { state, lang, actions, offline } = props;
  const m = messages[lang];
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    change();
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  const dayOrders = state.orders.filter(
    (order) => !order.historical && order.businessDay === state.businessDay,
  );
  const activeIds = new Set(
    dayOrders
      .filter(
        (order) => order.status !== "Entregado" && order.status !== "Cancelado",
      )
      .map((order) => order.id),
  );
  const pending = state.tickets.filter(
    (ticket) => activeIds.has(ticket.orderId) && ticket.status === "Pendiente",
  );
  const classic = state.products.find((product) => product.id === "PROD-01");
  const raised =
    state.ingredients.find((i) => i.id === "INS-01")?.unitCost === 0.056;

  return (
    <section className="command">
      <header className="cmd-title">
        <div>
          <h1>{m.command}</h1>
          <p>{m.commandSubtitle}</p>
        </div>
        <div className="cmd-actions">
          <button
            className="ui-button"
            onClick={async () => {
              try {
                if (full) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              } catch {
                setError(m.failed);
              }
            }}
          >
            {full ? (
              <Minimize2 aria-hidden="true" />
            ) : (
              <Maximize2 aria-hidden="true" />
            )}
            {full ? m.exitFull : m.full}
          </button>
          <div className="cmd-demo" role="group" aria-label={m.commandDemo}>
            <small>{m.commandDemo}</small>
            <button
              className="ui-button"
              data-testid="command-price"
              aria-busy={busy}
              disabled={raised || busy || offline}
              onClick={async () => {
                setBusy(true);
                try {
                  await actions.aplicarAlzaDemo();
                } catch (e) {
                  setError(e instanceof Error ? e.message : m.failed);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <TrendingUp aria-hidden="true" />
              {raised ? m.applied : m.price}
            </button>
          </div>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <dl className="cmd-indicators">
        <div>
          <dt>{m.commandSales}</dt>
          <dd>{cash(lang, state.summary.sales)}</dd>
        </div>
        <div>
          <dt>{m.commandOrders}</dt>
          <dd>{number(lang, state.summary.active)}</dd>
        </div>
        <div>
          <dt>{m.commandTickets}</dt>
          <dd className="cmd-ticket-count">
            <span>
              {m.kitchen}{" "}
              <b>
                {pending.filter((ticket) => ticket.area === "Cocina").length}
              </b>
            </span>
            <span>
              {m.bar}{" "}
              <b>
                {pending.filter((ticket) => ticket.area === "Barra").length}
              </b>
            </span>
          </dd>
        </div>
        <div>
          <dt>{m.commandAlerts}</dt>
          <dd>{number(lang, state.alerts.length)}</dd>
        </div>
        <div>
          <dt>{m.commandClassic}</dt>
          <dd>
            {classic
              ? `${pct(lang, classic.baseMargin)} → ${pct(lang, classic.margin)}`
              : "—"}
          </dd>
          <small>{m.commandMarginBasis}</small>
        </div>
      </dl>
      <CommandPlan state={state} lang={lang} />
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
      {dayOrders.some((order) => order.officialDemo) && (
        <CommandTargets state={state} lang={lang} />
      )}
    </section>
  );
}
