import { useEffect, useRef, useState } from "react";
import { ClipboardList, Plus, ShoppingBasket } from "lucide-react";
import { copy, money } from "./copy";
import { newDraft, readDraft, saveDraft, type Draft } from "./draft";
import { Menu } from "./Menu";
import { Cart } from "./Cart";
import { Orders } from "./Orders";
import type { OperationProps } from "./shared";

export function Cash({ state, lang, mutate, compact = false }: OperationProps) {
  const t = copy[lang],
    root = useRef<HTMLElement>(null),
    lock = useRef(false);
  const [draft, setDraft] = useState(readDraft),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"new" | "orders">("new"),
    [message, notify] = useState("");
  const active = state.orders.filter(
    (o) => !o.historical && !["Entregado", "Cancelado"].includes(o.status),
  ).length;
  const subtotal = state.products.reduce(
    (sum, p) => sum + p.price * (draft.cart[p.id] ?? 0),
    0,
  );
  const quantity = Object.values(draft.cart).reduce((n, v) => n + v, 0);
  useEffect(() => saveDraft(draft), [draft]);
  useEffect(() => {
    if (message) {
      const timer = window.setTimeout(() => notify(""), 6500);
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
    lock.current = true;
    setBusy(true);
    try {
      const result = await mutate("/orders", {
        key: draft.orderKey,
        mode: draft.mode,
        table: draft.table,
        items: Object.entries(draft.cart).map(([productId, quantity]) => ({
          productId,
          quantity,
        })),
      });
      if (!result) return;
      const next = newDraft();
      saveDraft(next);
      setDraft(next);
      notify(t.confirmed + " #" + result.id);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.loadingError);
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
            data-testid="cash-new"
            aria-pressed={tab === "new"}
            onClick={() => setTab("new")}
          >
            <Plus size={16} />
            {t.newOrder}
          </button>
          <button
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
        {message}
      </div>
      {tab === "orders" ? (
        <Orders state={state} lang={lang} mutate={mutate} notify={notify} />
      ) : (
        <div className="ops-pos">
          {quantity > 0 && (
            <button className="ops-jump ops-primary" onClick={jump}>
              <ShoppingBasket size={17} />
              {t.review} <b>{money(subtotal, lang)}</b>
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
