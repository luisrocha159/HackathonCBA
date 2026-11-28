import { Check, ReceiptText, ShoppingBag, Utensils } from "lucide-react";
import { useId } from "react";
import { copy, money, productName, type Language } from "./copy";
import type { Draft, Mode } from "./draft";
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
  totalText: string;
}) {
  const t = copy[lang],
    heading = useId();
  const lines = products.filter((p) => draft.cart[p.id] > 0);
  const count = lines.reduce((n, p) => n + draft.cart[p.id], 0);

  const tables = (
    <div className="ops-tables">
      <span>{t.chooseTable}</span>
      <div role="group" aria-label={t.chooseTable}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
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
      <label className="ops-other-tables">
        {t.otherTables}
        <select
          aria-label={t.otherTables}
          value={draft.table > 12 ? draft.table : ""}
          disabled={busy}
          onChange={(e) => {
            if (e.target.value) setTable(Number(e.target.value));
          }}
        >
          <option value="" disabled>
            13–50
          </option>
          {Array.from({ length: 38 }, (_, i) => i + 13).map((n) => (
            <option key={n} value={n}>
              {t.table} {n}
            </option>
          ))}
        </select>
      </label>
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
                {t.table} {draft.table}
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
          <strong data-testid="cart-total">{totalText}</strong>
        </div>
        <button
          type="button"
          className="ui-button ui-primary ui-full ops-checkout"
          data-testid="confirm-order"
          aria-busy={busy}
          aria-describedby={!count ? heading + "-empty" : undefined}
          disabled={!count || busy}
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
