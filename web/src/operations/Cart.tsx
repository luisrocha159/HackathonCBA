import { Check, Ellipsis, ReceiptText, ShoppingBag, Utensils, X } from "lucide-react";
import { useId } from "react";
import { cashCopy, copy, money, productName, quantityText, type Language } from "./copy";
import { QuantityInput } from "./Menu";
import { isSelectableTable, LAST_TABLE, type Draft, type Mode } from "./draft";
import type { Quote } from "../data/api";
import type { Product } from "./shared";

export type TableActivity = { since: number; status: "delivery" | "payment" };

export function Cart({
  draft,
  now,
  tableActivity,
  products,
  lang,
  setMode,
  setTable,
  setQuantity,
  clearItems,
  discardDraft,
  busy,
  confirm,
  compact,
  quote,
  totalText,
}: {
  draft: Draft;
  now: number;
  tableActivity: ReadonlyMap<number, TableActivity>;
  products: Product[];
  lang: Language;
  setMode: (mode: Mode) => void;
  setTable: (n: number) => void;
  setQuantity: (id: string, quantity: number) => void;
  clearItems: () => void;
  discardDraft: () => void;
  busy: boolean;
  confirm: () => void;
  compact: boolean;
  quote: Quote | null;
  totalText: string | null;
}) {
  const t = copy[lang],
    heading = useId();
  const labels = cashCopy[lang];
  const lines = products.filter((p) => draft.cart[p.id] > 0);
  const count = lines.reduce((n, p) => n + draft.cart[p.id], 0);
  const needsTable = draft.mode === "mesa" && !isSelectableTable(draft.table);

  const tables = (
    <div className="ops-tables">
      <span className="ops-tables-label">
        {t.chooseTable}
        <span className="ops-table-legend">
          <small data-table-status="delivery"><i aria-hidden="true" />{labels.tableDelivery}</small>
          <small data-table-status="payment"><i aria-hidden="true" />{labels.tablePayment}</small>
        </span>
      </span>
      <div role="group" aria-label={t.chooseTable}>
        {Array.from({ length: LAST_TABLE }, (_, i) => i + 1).map((n) => {
          const activity = tableActivity.get(n);
          const seconds = Math.max(0, Math.floor((now - (activity?.since ?? now)) / 1000));
          const elapsed = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
          const label = activity?.status === "delivery" ? labels.tableDelivery : labels.tablePayment;
          return <button
            className="ui-button ops-table-choice"
            key={n}
            data-testid={"table-" + n}
            data-table-status={activity?.status}
            disabled={busy}
            aria-label={`${t.table} ${n}${activity ? ` · ${label} · ${elapsed}` : ""}`}
            aria-pressed={draft.table === n}
            onClick={() => setTable(n)}
          >
            <span className="ops-table-number">{n}</span>
            {activity && <small>{elapsed}</small>}
          </button>;
        })}
      </div>
    </div>
  );
  return (
    <aside className="ops-cart" aria-labelledby={heading} tabIndex={-1}>
      <div className="ops-cart-title">
        <ReceiptText size={21} />
        <h2 id={heading}>{t.ticket}</h2>
        <span>{quantityText(count, lang)}</span>
        {count > 0 && (
          <details className="ops-draft-actions"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.preventDefault();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary className="ui-button ui-icon ui-text" aria-label={labels.draftActions} title={labels.draftActions}>
              <Ellipsis size={18} />
            </summary>
            <div className="ops-draft-options">
              <button type="button" className="ui-button ui-text ui-full" disabled={busy} onClick={clearItems}>
                {labels.clearItems}
              </button>
              <button type="button" className="ui-button ui-text ui-full" disabled={busy} onClick={discardDraft}>
                {labels.discardDraft}
              </button>
            </div>
          </details>
        )}
      </div>
      <div className="ops-cart-content">
        <div className="ops-mode" aria-label={t.location} role="group">
          <button
            className="ui-button ui-segment"
            data-testid="mode-mesa"
            disabled={busy}
            aria-pressed={draft.mode === "mesa"}
            onClick={() => setMode("mesa")}
          >
            <Utensils size={16} />
            {t.table}
          </button>
          <button
            className="ui-button ui-segment"
            data-testid="mode-llevar"
            disabled={busy}
            aria-pressed={draft.mode === "llevar"}
            onClick={() => setMode("llevar")}
          >
            <ShoppingBag size={16} />
            {t.takeaway}
          </button>
        </div>
        {draft.mode === "mesa" ? (
          compact ? (
            <details className="ops-table-drawer">
              <summary>
                {needsTable ? t.chooseTable : `${t.table} ${draft.table}`}
              </summary>
              {tables}
            </details>
          ) : (
            tables
          )
        ) : (
          <p className="ops-pack">{t.packing}</p>
        )}
        <div className="ops-cart-lines">
          {lines.length ? (
            lines.map((p) => (
              <div className="ops-cart-line ops-editable-line" key={p.id}>
                <span>{productName(t, p)}</span>
                <b>
                  {quote
                    ? money(
                        quote.lines.find((line) => line.productId === p.id)!
                          .subtotal,
                        lang,
                      )
                    : "—"}
                </b>
                <QuantityInput value={draft.cart[p.id]} name={productName(t, p)}
                  lang={lang} busy={busy} save={(value) => setQuantity(p.id, value)} />
                <button type="button" className="ui-button ui-icon ui-text ops-remove-line"
                  aria-label={labels.removeItem + " " + productName(t, p)}
                  title={labels.removeItem}
                  disabled={busy} onClick={() => setQuantity(p.id, 0)}>
                  <X size={16} />
                </button>
              </div>
            ))
          ) : (
            <p className="ops-cart-empty" id={heading + "-empty"}>
              {t.emptyCart}
            </p>
          )}
        </div>
        <div className="ops-cart-total">
          <span>{t.total}</span>
          <strong data-testid="cart-total" aria-live="polite">{totalText ?? "—"}</strong>
        </div>
        <button
          type="button"
          className="ui-button ui-primary ui-full ops-checkout"
          data-testid="confirm-order"
          aria-busy={busy}
          aria-describedby={!count ? heading + "-empty" : undefined}
          disabled={!count || busy || needsTable}
          onClick={confirm}
        >
          <Check size={19} />
          {busy ? t.confirming : t.confirm}
        </button>
      </div>
    </aside>
  );
}
