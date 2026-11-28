import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Plus, ShoppingBasket } from "lucide-react";
import { copy, money, type Labels } from "./copy";
import { isSelectableTable, newDraft, readDraft, saveDraft, type Draft } from "./draft";
import { Menu } from "./Menu";
import { Cart } from "./Cart";
import { Orders } from "./Orders";
import type { OperationProps } from "./shared";

import type { Quote } from "../data/api";
import { apiMessage } from "../errors";
export type Notice = { key: keyof Labels; id?: number } | { error: string };
export function Cash({
  state,
  lang,
  actions,
  offline,
  compact = false,
}: OperationProps) {
  const t = copy[lang],
    root = useRef<HTMLElement>(null),
    lock = useRef(false);
  const [draft, setDraft] = useState(readDraft),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"new" | "orders">("new"),
    [message, notify] = useState<Notice | null>(null);
  const active = state.summary.active;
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
  function change(id: string, amount: number) {
    if (lock.current) return;
    setDraft((prev) => {
      const cart = { ...prev.cart },
        n = (cart[id] ?? 0) + amount;
      if (n > 0) cart[id] = n;
      else delete cart[id];
      return { ...prev, cart };
    });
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
      const next = newDraft();
      saveDraft(next);
      setDraft(next);
      notify(
        result.kind === "confirmed"
          ? { key: "confirmed", id: result.id }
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
        tab !== "new" ||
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
        change(product.id, 1);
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
      <header className="ops-head">
        <div>
          <h1>{compact ? t.cash : t.cashTitle}</h1>
          {!compact && <p>{t.cashIntro}</p>}
        </div>
        <div className="ops-tabs" role="group" aria-label={t.cashTitle}>
          <button
            className="ui-button ui-segment"
            data-testid="cash-new"
            aria-pressed={tab === "new"}
            onClick={() => setTab("new")}
          >
            <Plus size={16} />
            {t.newOrder}
          </button>
          <button
            className="ui-button ui-segment"
            data-testid="cash-active"
            aria-pressed={tab === "orders"}
            onClick={() => setTab("orders")}
          >
            <ClipboardList size={16} />
            {t.active}
            <b>{active}</b>
          </button>
        </div>
      </header>
      <div className="ops-feedback" role="status">
        {message &&
          ("error" in message
            ? apiMessage(message.error, lang)
            : String(t[message.key]) + (message.id ? " #" + message.id : ""))}
      </div>
      {tab === "orders" ? (
        <Orders
          state={state}
          lang={lang}
          actions={actions}
          offline={offline}
          notify={notify}
        />
      ) : (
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
            change={change}
            busy={busy}
            compact={compact}
          />
          <Cart
            quote={exact}
            totalText={totalText}
            draft={draft}
            products={state.products}
            lang={lang}
            setMode={(mode) => destinationChoice({ mode })}
            setTable={(table) => destinationChoice({ table })}
            busy={busy}
            compact={compact}
            confirm={confirm}
          />
        </div>
      )}
    </section>
  );
}
