import { Check, ReceiptText, ShoppingBag, Utensils } from "lucide-react";
import { useId } from "react";
import { copy, money, productName, type Language } from "./copy";
import { isSelectableTable, LAST_TABLE, type Draft, type Mode } from "./draft";
import type { Quote } from "../data/api";
import type { Product } from "./shared";

export function Cart({
  draft,
  products,
  lang,
  setMode,
  setTable,
  busy,
  confirm,
  compact,
  quote,
  totalText,
}: {
  draft: Draft;
  products: Product[];
  lang: Language;
  setMode: (mode: Mode) => void;
  setTable: (n: number) => void;
  busy: boolean;
  confirm: () => void;
  compact: boolean;
  quote: Quote | null;
  totalText: string | null;
}) {
  const t = copy[lang],
    heading = useId();
  const lines = products.filter((p) => draft.cart[p.id] > 0);
  const count = lines.reduce((n, p) => n + draft.cart[p.id], 0);
  const needsTable = draft.mode === "mesa" && !isSelectableTable(draft.table);

  const tables = (
    <div className="ops-tables">
      <span>{t.chooseTable}</span>
      <div role="group" aria-label={t.chooseTable}>
        {Array.from({ length: LAST_TABLE }, (_, i) => i + 1).map((n) => (
          <button
            className="ui-button ui-segment"
            key={n}
            data-testid={"table-" + n}
            disabled={busy}
            aria-label={t.table + " " + n}
            aria-pressed={draft.table === n}
            onClick={() => setTable(n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <aside className="ops-cart" aria-labelledby={heading} tabIndex={-1}>
      <div className="ops-cart-title">
        <ReceiptText size={21} />
        <h2 id={heading}>{t.ticket}</h2>
        <span>{count}</span>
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
              <div className="ops-cart-line" key={p.id}>
                <span className="ops-line-qty">{draft.cart[p.id]}×</span>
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
              </div>
            ))
          ) : (
            <p className="ops-cart-empty" id={heading + "-empty"}>
              <ReceiptText size={22} />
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
        {!compact && <p className="ops-keyhint">{t.shortcuts}</p>}
      </div>
    </aside>
  );
}
