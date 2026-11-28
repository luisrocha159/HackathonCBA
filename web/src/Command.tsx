import { useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Flame,
  Maximize2,
  Minimize2,
  PackageCheck,
  Plus,
  TrendingUp,
  X,
} from "lucide-react";
import { CommandPlan } from "./admin/PlanHeadlines";
import {
  auditDetail,
  cash,
  dateLabel,
  itemName,
  number,
  pct,
  quantity,
  strings,
} from "./i18n";
import { messages } from "./messages";
import { Cash } from "./operations";
import { destination, statusName } from "./operations/copy";
import type { OperationProps } from "./operations/shared";
import type { Area, Lang, Order, State, Ticket } from "./types";
import "./command.css";

const serviceIngredients = new Set(["INS-01", "INS-11", "INS-12", "INS-13"]);
const areas: Area[] = ["Cocina", "Barra"];
const newestFirst = (
  a: { createdAt: string; id: number },
  b: { createdAt: string; id: number },
) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id;

function OrderCard({
  order,
  tickets,
  lang,
}: {
  order: Order;
  tickets: Ticket[];
  lang: Lang;
}) {
  const m = messages[lang];
  const ops = strings(lang).ops;
  const steps: {
    area: string;
    status: string;
    icon: typeof Check;
    tone: string;
    testId?: string;
  }[] = [
    { area: m.cash, status: m.commandRegistered, icon: Check, tone: "done" },
    ...areas.flatMap((area) => {
      const ticket = tickets.find((item) => item.area === area);
      if (!ticket) return [];
      return [
        {
          area: area === "Cocina" ? m.kitchen : m.bar,
          status: statusName(ops, ticket.status),
          icon:
            ticket.status === "Listo"
              ? Check
              : ticket.status === "En preparación"
                ? Flame
                : Clock3,
          tone:
            ticket.status === "Listo"
              ? "done"
              : ticket.status === "En preparación"
                ? "working"
                : "waiting",
          testId: `ticket-${area}-${order.id}`,
        },
      ];
    }),
    {
      area: m.commandDelivery,
      status:
        order.status === "Listo" ? m.commandReadyDelivery : m.commandAwaiting,
      icon: order.status === "Listo" ? PackageCheck : Clock3,
      tone: order.status === "Listo" ? "done" : "waiting",
    },
  ];

  return (
    <article
      className="cmd-order"
      aria-labelledby={`command-order-${order.id}`}
    >
      <header>
        <h3 id={`command-order-${order.id}`}>
          #{order.id} <span>{destination(ops, order)}</span>
        </h3>
        <time dateTime={order.createdAt}>
          {dateLabel(lang, order.createdAt, true)}
        </time>
        <strong>{cash(lang, order.total)}</strong>
      </header>
      <ul className="cmd-order-products" role="list">
        {order.items.map((item) => (
          <li key={item.productId}>
            <b>{number(lang, item.quantity)}×</b>{" "}
            {itemName(lang, item.productId, item.name)}
          </li>
        ))}
      </ul>
      <ol className="cmd-order-steps" role="list">
        {steps.map(({ area, status, icon: Icon, tone, testId }, index) => (
          <li key={area} data-testid={testId}>
            {index > 0 && (
              <ChevronRight className="cmd-step-arrow" aria-hidden="true" />
            )}
            <span className="cmd-step-symbol" data-tone={tone}>
              <Icon aria-hidden="true" />
            </span>
            <span>
              <b>{area}</b>
              <small>{status}</small>
            </span>
          </li>
        ))}
      </ol>
    </article>
  );
}

function movementReference(lang: Lang, reference: string) {
  const match = /^(PED|OC)-(\d+)$/.exec(reference);
  if (!match) return auditDetail(lang, reference);
  const m = messages[lang];
  return `${match[1] === "PED" ? m.commandOrderRef : m.commandPurchaseRef} #${match[2]}`;
}

function CommandInventory({ state, lang }: { state: State; lang: Lang }) {
  const m = messages[lang];
  const { admin } = strings(lang);
  const ingredients = state.ingredients.filter(
    (ingredient) =>
      serviceIngredients.has(ingredient.id) || ingredient.belowMinimum,
  );
  const movements = [...state.movements].sort(newestFirst).slice(0, 5);
  return (
    <div className="cmd-inventory">
      <section className="cmd-stock" aria-labelledby="command-stock-title">
        <h2 id="command-stock-title">{m.commandStock}</h2>
        <ul role="list">
          {ingredients.map((ingredient) => (
            <li key={ingredient.id} data-low={ingredient.belowMinimum}>
              <div className="cmd-stock-value">
                <b>{itemName(lang, ingredient.id, ingredient.name)}</b>
                <strong>
                  {quantity(lang, ingredient.stock, ingredient.unit)}
                </strong>
              </div>
              <div className="cmd-stock-track" aria-hidden="true">
                <span style={{ width: `${ingredient.stockPercent}%` }} />
                <i
                  style={{ insetInlineStart: `${ingredient.minimumPercent}%` }}
                />
              </div>
              <div className="cmd-stock-caption">
                <span>
                  {ingredient.belowMinimum ? (
                    <CircleAlert aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {ingredient.belowMinimum ? admin.low : admin.enough}
                </span>
                <span>
                  {admin.minimum}{" "}
                  {quantity(lang, ingredient.minStock, ingredient.unit)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section
        className="cmd-movements"
        aria-labelledby="command-movements-title"
      >
        <h2 id="command-movements-title">{m.commandMovements}</h2>
        {movements.length === 0 ? (
          <p>{m.commandMovementsEmpty}</p>
        ) : (
          <ol role="list">
            {movements.map((movement) => {
              const outgoing = movement.quantity < 0;
              const Icon = outgoing ? ArrowDownLeft : ArrowUpRight;
              const reference = movementReference(lang, movement.reference);
              return (
                <li key={movement.id}>
                  <Icon className="cmd-movement-icon" aria-hidden="true" />
                  <span>
                    <b>
                      {outgoing ? "−" : "+"}
                      {quantity(
                        lang,
                        Math.abs(movement.quantity),
                        movement.unit,
                      )}
                    </b>{" "}
                    {itemName(lang, movement.ingredientId, movement.name)}
                    {reference && <small>{reference}</small>}
                  </span>
                  <time dateTime={movement.createdAt}>
                    {dateLabel(lang, movement.createdAt, true)}
                  </time>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}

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

function CashDrawer({
  onClose,
  ...props
}: OperationProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { app, ops } = strings(props.lang);
  useEffect(() => {
    const drawer = dialog.current;
    drawer?.showModal();
    return () => drawer?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="cmd-drawer"
      aria-labelledby="command-drawer-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="cmd-drawer-body">
        <header className="cmd-drawer-header">
          <h2 id="command-drawer-title">{ops.newOrder}</h2>
          <button
            className="ui-button ui-icon"
            type="button"
            aria-label={app.close}
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </header>
        <Cash {...props} />
      </div>
    </dialog>
  );
}

export function Command(props: OperationProps) {
  const { state, lang, actions, offline } = props;
  const m = messages[lang];
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    change();
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  const dayOrders = state.orders.filter(
    (order) => !order.historical && order.businessDay === state.businessDay,
  );
  const active = dayOrders
    .filter(
      (order) => order.status !== "Entregado" && order.status !== "Cancelado",
    )
    .sort(newestFirst);
  const activeIds = new Set(active.map((order) => order.id));
  const activeTickets = new Map<number, Ticket[]>();
  const pending = { Cocina: 0, Barra: 0 };
  for (const ticket of state.tickets) {
    if (!activeIds.has(ticket.orderId)) continue;
    const tickets = activeTickets.get(ticket.orderId) ?? [];
    tickets.push(ticket);
    activeTickets.set(ticket.orderId, tickets);
    if (ticket.status === "Pendiente") pending[ticket.area]++;
  }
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
            className="ui-button ui-primary"
            type="button"
            onClick={() => setCashOpen(true)}
          >
            <Plus aria-hidden="true" />
            {strings(lang).ops.newOrder}
          </button>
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
          <dd data-testid="admin-sales">{cash(lang, state.summary.sales)}</dd>
        </div>
        <div>
          <dt>{m.commandOrders}</dt>
          <dd>{number(lang, state.summary.active)}</dd>
        </div>
        <div>
          <dt>{m.commandTickets}</dt>
          <dd className="cmd-ticket-count">
            <span>
              {m.kitchen} <b>{number(lang, pending.Cocina)}</b>
            </span>
            <span>
              <span className="cmd-ticket-divider" aria-hidden="true">
                ·
              </span>
              {m.bar} <b>{number(lang, pending.Barra)}</b>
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
            <small>{m.commandMarginBasis}</small>
          </dd>
        </div>
      </dl>
      <div className="cmd-live">
        <section className="cmd-stream" aria-labelledby="command-stream-title">
          <h2 id="command-stream-title">{m.commandOrders}</h2>
          {active.length === 0 ? (
            <p className="cmd-empty">{m.commandOrderEmpty}</p>
          ) : (
            <div className="cmd-orders">
              {active.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  tickets={activeTickets.get(order.id) ?? []}
                  lang={lang}
                />
              ))}
            </div>
          )}
        </section>
        <CommandInventory state={state} lang={lang} />
      </div>
      <CommandPlan state={state} lang={lang} />
      {dayOrders.some((order) => order.officialDemo) && (
        <CommandTargets state={state} lang={lang} />
      )}
      {cashOpen && <CashDrawer {...props} onClose={() => setCashOpen(false)} />}
    </section>
  );
}
