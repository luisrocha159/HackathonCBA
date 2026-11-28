import { useState } from "react";
import {
  LayoutGrid,
  Minus,
  Plus,
  Search,
  Utensils,
  CupSoda,
} from "lucide-react";
import { copy, money, productName, type Language } from "./copy";
import type { Product } from "./shared";
import { FoodArt } from "./FoodArt";

function Stepper({
  value,
  name,
  id,
  change,
  lang,
  busy,
}: {
  value: number;
  name: string;
  id: string;
  change: (id: string, amount: number) => void;
  lang: Language;
  busy: boolean;
}) {
  const t = copy[lang];
  return (
    <div className="quantity-control">
      <button
        className="ui-button ui-icon ui-quantity"
        type="button"
        disabled={!value || busy}
        aria-label={t.minus + " " + name}
        onClick={() => change(id, -1)}
      >
        <Minus size={16} />
      </button>
      <output aria-label={t.quantity + " " + name}>{value}</output>
      <button
        className="ui-button ui-icon ui-quantity"
        type="button"
        data-testid={"add-" + id}
        disabled={busy}
        aria-label={t.add + " " + name}
        onClick={() => change(id, 1)}
      >
        <Plus size={18} />
      </button>
    </div>
  );
}
export function Menu({
  products,
  lang,
  cart,
  change,
  busy,
  compact,
}: {
  products: Product[];
  lang: Language;
  cart: Record<string, number>;
  change: (id: string, amount: number) => void;
  busy: boolean;
  compact: boolean;
}) {
  const t = copy[lang];
  const [area, setArea] = useState("all");
  const [search, setSearch] = useState("");
  const groups = [
    { key: "all", title: t.all, Icon: LayoutGrid },
    { key: "Cocina", title: t.dishes, Icon: Utensils },
    { key: "Barra", title: t.drinks, Icon: CupSoda },
  ];
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const visible = products.filter(
    (p) =>
      (area === "all" || area === p.area) &&
      normalize(productName(t, p)).includes(normalize(search.trim())),
  );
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
          <label className="ops-search">
            <Search size={16} />
            <input
              type="search"
              aria-label={t.search}
              placeholder={t.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="ops-product-grid">
        {visible.map((p) => (
          <article key={p.id} className={"ops-product ops-art-" + p.art}>
            <div className="ops-product-image">
              <button
                type="button"
                className="ui-button ui-text ui-full ops-product-photo"
                data-testid={"photo-add-" + p.id}
                aria-label={t.add + " " + productName(t, p)}
                disabled={busy}
                onClick={() => change(p.id, 1)}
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
                <Stepper
                  id={p.id}
                  value={cart[p.id] ?? 0}
                  name={productName(t, p)}
                  change={change}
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
