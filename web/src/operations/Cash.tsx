import { useEffect, useMemo, useRef, useState } from "react";
import { Banknote, BellRing, ClipboardList, ShoppingBasket, X } from "lucide-react";
import { boliviaDate, boliviaTime, cashCopy, copy, destination, money, quantityText, type Labels } from "./copy";
import { isSelectableTable, MAX_ORDER_QUANTITY, newDraft, readDraft, saveDraft, type Draft } from "./draft";
import { Menu, MenuFilters, type MenuArea } from "./Menu";
import { Cart, type TableActivity } from "./Cart";
import { isPendingCollection, Orders, type OrdersFilter } from "./Orders";
import type { OperationProps } from "./shared";

import type { Quote } from "../data/api";
import { apiMessage } from "../errors";
export type Notice = { key: keyof Labels; id?: number } | { error: string };
const READY_ALERT_MS = 60_000;

export function Cash({
  state,
  lang,
  actions,
  offline,
  compact = false,
}: OperationProps) {
  const t = copy[lang],
    labels = cashCopy[lang],
    root = useRef<HTMLElement>(null),
    ordersDialog = useRef<HTMLDialogElement>(null),
    lock = useRef(false),
    deliveryLock = useRef(false);
  const [draft, setDraft] = useState(readDraft),
    [busy, setBusy] = useState(false);
  const [message, notify] = useState<Notice | null>(null);
  const [area, setArea] = useState<MenuArea>("all");
  const [ordersFilter, setOrdersFilter] = useState<OrdersFilter>("active");
  const [delivering, setDelivering] = useState<number | null>(null);
  const [deliveredHere, setDeliveredHere] = useState<string[]>([]);
  const [deliveryError, setDeliveryError] = useState<{ id: number; text: string } | null>(null);
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date().toISOString()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const active = state.summary.active;
  const collections = state.orders.filter(isPendingCollection);
  const pendingTables = new Set(
    collections.flatMap((order) => order.mode === "mesa" && order.table !== null ? [order.table] : []),
  ).size;
  const pendingTakeaways = collections.filter((order) => order.mode === "llevar").length;
  const collectionCount = [
    labels.tablesToCollect(pendingTables),
    pendingTakeaways > 0 ? labels.takeawaysToCollect(pendingTakeaways) : null,
  ].filter(Boolean).join(" · ");
  function openOrders(filter: OrdersFilter) {
    setOrdersFilter(filter);
    ordersDialog.current?.showModal();
  }
  const shiftOrders = state.orders.filter(
    (order) => !order.historical && order.businessDay === state.businessDay,
  );
  const tableActivity = new Map<number, TableActivity>();
  for (const order of shiftOrders) {
    if (
      order.mode !== "mesa" || order.table === null || order.status === "Cancelado" ||
      (order.status === "Entregado" && order.paid)
    ) continue;
    const previous = tableActivity.get(order.table);
    tableActivity.set(order.table, {
      since: Math.min(previous?.since ?? Infinity, Date.parse(order.createdAt)),
      status: previous?.status === "delivery" || order.status !== "Entregado" ? "delivery" : "payment",
    });
  }
  const readyTimes = useMemo(() => {
    const latest = new Map<number, number>();
    for (const ticket of state.tickets) {
      if (ticket.status !== "Listo") continue;
      const time = Date.parse(ticket.updatedAt);
      if (time > (latest.get(ticket.orderId) ?? 0)) latest.set(ticket.orderId, time);
    }
    return latest;
  }, [state.tickets]);
  const readyKey = (order: (typeof shiftOrders)[number]) =>
    order.id + "@" + (readyTimes.get(order.id) ?? order.createdAt);
  const cutoff = Date.parse(now) - READY_ALERT_MS;
  const readyOrders = shiftOrders.filter((order) =>
    order.status === "Listo" &&
    !deliveredHere.includes(readyKey(order)) &&
    (order.id === delivering || (readyTimes.get(order.id) ?? 0) > cutoff),
  );
  const readyAlert = readyOrders.find((order) => order.id === delivering) ??
    readyOrders.sort((a, b) => a.id - b.id)[0];
  async function deliverFromNotice() {
    if (!readyAlert || offline || deliveryLock.current) return;
    const order = readyAlert;
    deliveryLock.current = true;
    setDelivering(order.id);
    setDeliveryError(null);
    try {
      await actions.entregarPedido({ id: order.id });
      setDeliveredHere((previous) => [...previous, readyKey(order)]);
      notify({ key: "delivered", id: order.shiftNumber ?? order.id });
    } catch (error) {
      setDeliveryError({
        id: order.id,
        text: error instanceof Error ? apiMessage(error.message, lang) : t.loadingError,
      });
    } finally {
      setDelivering(null);
      deliveryLock.current = false;
    }
  }
  const items = useMemo(
    () =>
      Object.entries(draft.cart).map(([productId, quantity]) => ({
        productId,
        quantity,
      })),
    [draft.cart],
  );
  const quantity = items.reduce((n, line) => n + line.quantity, 0);
  const [quote, setQuote] = useState<{
    items: typeof items;
    quote: Quote;
    version: number;
  } | null>(null);
  const [quoteFailed, setQuoteFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setQuoteFailed(false);
    if (offline || !items.length) return;
    const timer = window.setTimeout(() => {
      actions
        .cotizarPedido({ items })
        .then((value) => {
          if (current)
            setQuote({ items, quote: value, version: state.version });
        })
        .catch(() => {
          if (current) setQuoteFailed(true);
        });
    }, 100);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [items, actions.cotizarPedido, offline, state.version]);
  const exact =
    quote?.items === items && quote.version === state.version
      ? quote.quote
      : null;
  const totalText = !quantity
    ? money(0, lang)
    : exact
      ? money(exact.total, lang)
      : offline || quoteFailed
        ? t.quotePending
        : null;
  useEffect(() => saveDraft(draft), [draft]);
  useEffect(() => {
    if (message) {
      const timer = window.setTimeout(() => notify(null), 6500);
      return () => window.clearTimeout(timer);
    }
  }, [message]);
  function updateQuantity(id: string, update: (previous: number) => number) {
    if (lock.current) return;
    setDraft((prev) => {
      const cart = { ...prev.cart },
        n = update(cart[id] ?? 0);
      if (n > MAX_ORDER_QUANTITY || n === (cart[id] ?? 0)) return prev;
      if (n > 0) cart[id] = n;
      else delete cart[id];
      return { ...prev, cart };
    });
  }
  const add = (id: string) => updateQuantity(id, (previous) => previous + 1);
  const setQuantity = (id: string, value: number) => updateQuantity(id, () => value);
  function clearItems() {
    if (!lock.current) setDraft((prev) => ({ ...prev, cart: {} }));
  }
  function discardDraft() {
    if (!lock.current) setDraft(newDraft());
  }
  async function confirm() {
    if (lock.current || !quantity) return;
    if (draft.mode === "mesa" && !isSelectableTable(draft.table)) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await actions.crearPedido({
        key: draft.orderKey,
        mode: draft.mode,
        table: draft.table,
        items,
      });
      if (!result) return;
      const next = newDraft(draft.table);
      saveDraft(next);
      setDraft(next);
      notify(
        result.kind === "confirmed"
          ? { key: "confirmed", id: result.shiftNumber ?? result.id }
          : { key: result.kind === "rejected" ? "queueRejected" : "queued" },
      );
    } catch (err) {
      notify(
        err instanceof Error ? { error: err.message } : { key: "loadingError" },
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (
        e.defaultPrevented ||
        e.altKey ||
        target.closest(
          'input, textarea, select, dialog, [contenteditable="true"]',
        ) ||
        document.querySelector('dialog[open], [role="dialog"]')
      )
        return;
      if (compact && !root.current?.contains(target)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void confirm();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.shiftKey || !/^[1-5]$/.test(e.key))
        return;
      const product = state.products[Number(e.key) - 1];
      if (product) {
        e.preventDefault();
        add(product.id);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function destinationChoice(patch: Partial<Pick<Draft, "mode" | "table">>) {
    if (!lock.current) setDraft((prev) => ({ ...prev, ...patch }));
  }
  function jump() {
    const el = root.current?.querySelector<HTMLElement>(".ops-cart");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "start" });
  }
  return (
    <section
      ref={root}
      className={"ops-root ops-cash" + (compact ? " ops-compact" : "")}
      data-testid="cash"
    >
      <header className="ops-cash-header">
        {!compact && <MenuFilters area={area} select={setArea} lang={lang} />}
        <div className="ops-cash-meta">
          <time dateTime={now}>{boliviaDate(now, lang)} · {boliviaTime(now, lang)}</time>
          <div className="ops-shift-count">
            <span>{labels.shiftOrders}</span>
            <strong data-testid="shift-order-count" aria-live="polite">
              {quantityText(shiftOrders.length, lang)}
            </strong>
          </div>
        </div>
        <div className="ops-cash-actions">
          <button
            type="button"
            className="ui-button ui-segment"
            data-testid="cash-active"
            aria-haspopup="dialog"
            onClick={() => openOrders("active")}
          >
            <ClipboardList size={16} />
            {t.active}
            <b>{active}</b>
          </button>
          <button type="button" className={"ui-button ops-collection-button " + (collections.length ? "ui-primary" : "ui-segment")}
            data-testid="cash-collections" aria-haspopup="dialog"
            onClick={() => openOrders("unpaid")}>
            <Banknote size={16} />
            {t.unpaid} <b>{collectionCount}</b>
          </button>
        </div>
      </header>
      {readyAlert && (
        <div className="ops-ready-alert" data-testid="cash-ready-alert">
          <BellRing size={22} aria-hidden="true" />
          <div role="alert" aria-atomic="true">
            <strong>{labels.readyForDelivery}</strong>
            <p>{t.order} #{readyAlert.shiftNumber ?? readyAlert.id} · {destination(t, readyAlert)}</p>
            {deliveryError?.id === readyAlert.id && <p>{deliveryError.text}</p>}
          </div>
          <button type="button" className="ui-button ui-primary"
            aria-busy={delivering === readyAlert.id}
            disabled={offline || delivering !== null}
            onClick={() => void deliverFromNotice()}>
            {delivering === readyAlert.id ? t.saving : labels.deliverFromNotice}
          </button>
        </div>
      )}
      <div className="ops-feedback" role="status">
        {deliveryError && readyAlert?.id !== deliveryError.id && deliveryError.text}
        {message &&
          ("error" in message
            ? apiMessage(message.error, lang)
            : String(t[message.key]) + (message.id ? " #" + message.id : ""))}
      </div>
      <dialog ref={ordersDialog} className="ops-dialog ops-active-dialog" aria-label={t.active}>
        <div className="ops-dialog-head">
          <h2>{t.active}</h2>
          <button type="button" className="ui-button ui-icon" aria-label={t.back}
            onClick={() => ordersDialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <Orders
          state={state}
          lang={lang}
          actions={actions}
          offline={offline}
          notify={notify}
          filter={ordersFilter}
          setFilter={setOrdersFilter}
        />
      </dialog>
        <div className="ops-pos">
          {quantity > 0 && (
            <button className="ui-button ui-primary ops-cart-jump" onClick={jump}>
              <ShoppingBasket size={17} />
              {t.review} {totalText && <b>{totalText}</b>}
            </button>
          )}
          <Menu
            products={state.products}
            lang={lang}
            cart={draft.cart}
            add={add}
            setQuantity={setQuantity}
            busy={busy}
            area={area}
          />
          <Cart
            now={Date.parse(now)}
            tableActivity={tableActivity}
            quote={exact}
            totalText={totalText}
            draft={draft}
            products={state.products}
            lang={lang}
            setMode={(mode) => destinationChoice({ mode })}
            setTable={(table) => destinationChoice({ table })}
            setQuantity={setQuantity}
            clearItems={clearItems}
            discardDraft={discardDraft}
            busy={busy}
            compact={compact}
            confirm={confirm}
          />
        </div>
    </section>
  );
}
