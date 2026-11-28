import { useState } from "react";
import { LayoutGrid, Utensils, CupSoda } from "lucide-react";
import { copy, money, productName, quantityText, type Language } from "./copy";
import type { Product } from "./shared";
import { FoodArt } from "./FoodArt";
import { MAX_ORDER_QUANTITY } from "./draft";

export function QuantityInput({
  value,
  name,
  lang,
  busy,
  save,
}: {
  value: number;
  name: string;
  lang: Language;
  busy: boolean;
  save: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const quantity = Number(draft);
    if (/^\d+$/.test(draft) && quantity <= MAX_ORDER_QUANTITY && quantity !== value) {
      save(quantity);
    }
    setDraft(null);
  }

  return (
    <input
      className="ops-quantity-input"
      type="text"
      inputMode="numeric"
      aria-label={copy[lang].quantity + " " + name}
      disabled={busy}
      value={draft ?? quantityText(value, lang)}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
          event.currentTarget.select();
        }
      }}
    />
  );
}
export function Menu({
  products,
  lang,
  cart,
  add,
  setQuantity,
  busy,
  compact,
}: {
  products: Product[];
  lang: Language;
  cart: Record<string, number>;
  add: (id: string) => void;
  setQuantity: (id: string, amount: number) => void;
  busy: boolean;
  compact: boolean;
}) {
  const t = copy[lang];
  const [area, setArea] = useState("all");
  const groups = [
    { key: "all", title: t.all, Icon: LayoutGrid },
    { key: "Cocina", title: t.dishes, Icon: Utensils },
    { key: "Barra", title: t.drinks, Icon: CupSoda },
  ];
  const visible = products.filter((p) => area === "all" || area === p.area);
  return (
    <section className="ops-menu" aria-label={t.menu}>
      {!compact && (
        <div className="ops-menu-tools">
          <div className="ops-filters" role="group" aria-label={t.menu}>
            {groups.map(({ key, title, Icon }) => (
              <button
                className="ui-button ui-segment"
                type="button"
                key={key}
                aria-pressed={area === key}
                onClick={() => setArea(key)}
              >
                <Icon size={15} />
                {title}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="ops-product-grid">
        {visible.map((p) => (
          <article key={p.id} className={"ops-product ops-art-" + p.art}>
            <div className="ops-product-image">
              <button
                type="button"
                className="ui-button ui-text ui-full ops-product-photo"
                data-testid={"add-" + p.id}
                aria-label={t.add + " " + productName(t, p)}
                disabled={busy}
                onClick={() => add(p.id)}
              >
                <FoodArt id={p.id} />
              </button>
            </div>
            <div className="ops-product-body">
              <h3>{productName(t, p)}</h3>
              <p>
                {t.descriptions[Number(p.id.slice(-2)) - 1] ?? p.description}
              </p>
              <div className="ops-product-controls">
                <strong>{money(p.price, lang)}</strong>
                <QuantityInput
                  value={cart[p.id] ?? 0}
                  name={productName(t, p)}
                  save={(quantity) => setQuantity(p.id, quantity)}
                  lang={lang}
                  busy={busy}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
      {!visible.length && <p className="ops-empty">{t.noResults}</p>}
    </section>
  );
}
