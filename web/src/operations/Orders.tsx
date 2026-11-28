import { useEffect, useId, useRef, useState } from "react";
import {
  Banknote,
  Check,
  ChefHat,
  ClipboardList,
  CupSoda,
  X,
} from "lucide-react";
import {
  boliviaDate,
  boliviaTime,
  cashCopy,
  copy,
  destination,
  money,
  productName,
  statusName,
  type Language,
} from "./copy";
import type { OperationProps, Order } from "./shared";
import { apiMessage } from "../errors";

import type { Notice } from "./Cash";
type Action = { order: Order; kind: "pay" | "cancel" };
export type OrdersFilter = "active" | "unpaid" | "closed";
export const isPendingCollection = (order: Order) =>
  !order.historical && order.status === "Entregado" && !order.paid;
function OrderDialog({
  action,
  lang,
  busy,
  offline,
  close,
  submit,
  error,
}: {
  action: Action;
  lang: Language;
  busy: boolean;
  offline: boolean;
  error: string;
  close: () => void;
  submit: (body: { method?: string; reason?: string }) => void;
}) {
  const t = copy[lang],
    heading = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(action.kind === "pay" ? "efectivo" : "");
  const pay = action.kind === "pay";
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="ops-dialog"
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy && !offline) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !offline)
            submit(pay ? { method: value } : { reason: value.trim() });
        }}
      >
        <div className="ops-dialog-head">
          <h2 id={heading}>
            {pay ? t.pay : t.cancel} #{action.order.shiftNumber ?? action.order.id}
          </h2>
          <button
            type="button"
            className="ui-button ui-icon"
            disabled={busy || offline}
            aria-label={t.back}
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        {pay ? (
          <>
            <strong className="ops-pay-total">
              {money(action.order.total, lang)}
            </strong>
            <label>
              {t.method}
              <select value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="efectivo">{t.cashMethod}</option>
                <option value="qr">{t.qrMethod}</option>
                <option value="tarjeta">{t.cardMethod}</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <p>{t.cancelNote}</p>
            <label>
              {t.reason}
              <textarea
                autoFocus
                required
                minLength={3}
                maxLength={500}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="ops-dialog-error">
            {error}
          </p>
        )}
        <div className="ops-dialog-foot">
          <button
            type="button"
            className="ui-button"
            disabled={busy || offline}
            onClick={close}
          >
            {t.back}
          </button>
          <button
            type="submit"
            className={pay ? "ui-button ui-primary" : "ui-button ui-danger"}
            aria-busy={busy}
            disabled={offline || busy || (!pay && value.trim().length < 3)}
          >
            {busy ? t.saving : pay ? t.register : t.cancel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function Orders({
  state,
  lang,
  actions,
  offline,
  notify,
  acknowledgedReady,
  filter,
  setFilter,
}: Pick<OperationProps, "state" | "lang" | "actions" | "offline"> & {
  notify: (msg: Notice) => void;
  acknowledgedReady: ReadonlySet<number>;
  filter: OrdersFilter;
  setFilter: (filter: OrdersFilter) => void;
}) {
  const t = copy[lang];
  const canCancel = state.role === "admin";
  const [action, setAction] = useState<Action | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [orderError, setOrderError] = useState("");
  const lock = useRef(false),
    [sending, setSending] = useState<number | null>(null);
  const busy = sending !== null;
  const isActive = (o: Order) =>
    !o.historical && o.status !== "Cancelado" && (o.status !== "Entregado" || !o.paid);
  const active = state.orders.filter(isActive);
  const groups = {
    active,
    unpaid: active.filter(isPendingCollection),
    closed: state.orders.filter((o) => !isActive(o)),
  };
  async function run(
    order: Order,
    kind: "pay" | "deliver" | "cancel",
    body: { method?: string; reason?: string } = {},
  ) {
    if (lock.current || (kind === "cancel" && !canCancel)) return;
    lock.current = true;
    setSending(order.id);
    setDialogError("");
    setOrderError("");
    try {
      if (kind === "deliver") await actions.entregarPedido({ id: order.id });
      if (kind === "pay")
        await actions.cobrarPedido({ id: order.id, method: body.method! });
      if (kind === "cancel")
        await actions.cancelarPedido({ id: order.id, reason: body.reason! });

      setAction(null);
      notify({
        key:
          kind === "deliver"
            ? "delivered"
            : kind === "pay"
              ? "paymentSaved"
              : "cancelled",
        id: order.shiftNumber ?? order.id,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : t.loadingError;
      if (action) setDialogError(message);
      else setOrderError(apiMessage(message, lang));
    } finally {
      lock.current = false;
      setSending(null);
    }
  }
  return (
    <section className="ops-orders">
      <div className="ops-orders-tools">
        <div className="ops-filters" role="group" aria-label={t.order}>
          {(["active", "unpaid", "closed"] as const).map((key) => (
            <button
              className="ui-button ui-segment"
              key={key}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {t[key]} <b>{groups[key].length}</b>
            </button>
          ))}
        </div>
        <span>
          {t.collected} <strong>{money(state.summary.collected, lang)}</strong>
        </span>
      </div>
      {orderError && <p className="ops-dialog-error" role="alert">{orderError}</p>}
      {groups[filter].map((o) => (
        <article key={o.id} className="ops-order-row">
          <header>
            <h3>#{o.shiftNumber ?? o.id}</h3>
            <strong>{destination(t, o)}</strong>
            <time dateTime={o.createdAt}>
              {o.businessDay !== state.businessDay && boliviaDate(o.businessDay, lang) + " · "}
              {boliviaTime(o.createdAt, lang)}
            </time>
            {o.historical && <small>{t.historical}</small>}
          </header>
          <div className="ops-order-info">
            <div>
              <p>
                {o.items
                  .map((i) => i.quantity + " × " + productName(t, i))
                  .join(" · ")}
              </p>
              <div className="ops-statuses">
                {state.tickets
                  .filter((ticket) => ticket.orderId === o.id)
                  .map((ticket) => (
                    <span key={ticket.id} data-status={ticket.status}>
                      {ticket.area === "Cocina" ? (
                        <ChefHat size={15} />
                      ) : (
                        <CupSoda size={15} />
                      )}
                      {ticket.area === "Cocina" ? t.kitchen : t.bar} ·{" "}
                      {statusName(t, ticket.status)}
                    </span>
                  ))}
                {o.status === "Entregado" && (
                  <span>
                    <Check size={14} />
                    {t.deliveredState}
                  </span>
                )}
                {acknowledgedReady.has(o.id) && (
                  <span>
                    <Check size={14} />
                    {cashCopy[lang].readyAcknowledged}
                  </span>
                )}
              </div>
            </div>
            <div className="ops-order-cost">
              <b>{money(o.total, lang)}</b>
              <small>
                {o.paid
                  ? t.paid
                  : o.status === "Cancelado"
                    ? t.cancelledState
                    : t.unpaid}
              </small>
            </div>
          </div>
          {isActive(o) && (
            <div className="ops-order-actions">
              {!o.paid && (
                <button
                  className="ui-button ui-primary"
                  disabled={busy || offline}
                  onClick={() => setAction({ order: o, kind: "pay" })}
                >
                  <Banknote size={16} />
                  {t.pay}
                </button>
              )}
              {o.status === "Listo" && (
                <button
                  className="ui-button ui-primary"
                  disabled={busy || offline}
                  aria-busy={sending === o.id && !action}
                  onClick={() => run(o, "deliver")}
                >
                  <Check size={16} />
                  {t.deliver}
                </button>
              )}
              {canCancel && o.status === "Pendiente" && !o.paid && (
                <button
                  className="ui-button ui-danger"
                  disabled={busy || offline}
                  onClick={() => setAction({ order: o, kind: "cancel" })}
                >
                  {t.cancel}
                </button>
              )}
            </div>
          )}
        </article>
      ))}
      {!groups[filter].length && (
        <div className="ops-blank">
          <ClipboardList size={28} />
          <h3>
            {filter === "active"
              ? t.emptyOrders
              : filter === "unpaid"
                ? cashCopy[lang].noPendingCollections
                : t.emptyClosed}
          </h3>
          <p>{t.firstOrder}</p>
        </div>
      )}
      {action && (
        <OrderDialog
          action={action}
          lang={lang}
          busy={busy}
          offline={offline}
          error={dialogError}
          close={() => {
            setAction(null);
            setDialogError("");
          }}
          submit={(body) => run(action.order, action.kind, body)}
        />
      )}
    </section>
  );
}
