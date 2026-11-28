import { useState } from "react";
import { LayoutGrid, Utensils, CupSoda } from "lucide-react";
import { copy, money, productName, quantityText, type Language } from "./copy";
import type { Product } from "./shared";
import { FoodArt } from "./FoodArt";
import { MAX_ORDER_QUANTITY } from "./draft";
import { menuPhotos } from "./photos/menuPhotos";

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
const groups = [
  { key: "all", label: "all", Icon: LayoutGrid },
  { key: "Cocina", label: "dishes", Icon: Utensils },
  { key: "Barra", label: "drinks", Icon: CupSoda },
] as const;
export type MenuArea = (typeof groups)[number]["key"];

export function MenuFilters({ area, select, lang }: {
  area: MenuArea;
  select: (area: MenuArea) => void;
  lang: Language;
}) {
  const t = copy[lang];
  return (
    <div className="ops-filters" role="group" aria-label={t.menu}>
      {groups.map(({ key, label, Icon }) => (
        <button className="ui-button ui-segment" type="button" key={key}
          aria-pressed={area === key} onClick={() => select(key)}>
          <Icon size={15} />
          {t[label]}
        </button>
      ))}
    </div>
  );
}

function ProductArt({ id }: { id: string }) {
  const photo = menuPhotos[id];
  const [failed, setFailed] = useState(false);

  return photo && !failed ? (
    <img className="ops-product-photo" src={photo.src} alt="" decoding="async"
      onError={() => setFailed(true)} />
  ) : (
    <FoodArt id={id} />
  );
}

function PhotoCredits({ products, lang }: { products: Product[]; lang: Language }) {
  const t = copy[lang];
  const creditedProducts = products.flatMap((product) => {
    const photo = menuPhotos[product.id];
    return photo ? [{ product, photo }] : [];
  });
  if (!creditedProducts.length) return null;

  return (
    <details className="ops-photo-credits">
      <summary>{t.photoCredits}</summary>
      <p>{t.photoEdits}</p>
      <ul>
        {creditedProducts.map(({ product, photo }) => {
          const sourceUrl = "https://commons.wikimedia.org/wiki/File:" +
            encodeURIComponent(photo.title.replaceAll(" ", "_"));
          return (
            <li key={product.id} data-photo-credit={product.id}>
              <strong>{productName(t, product)}</strong>
              <span>{photo.author}</span>
              <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{photo.title}</a>
              <a href={`https://creativecommons.org/licenses/by-sa/${photo.license}/`}
                target="_blank" rel="noopener noreferrer">CC BY-SA {photo.license}</a>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export function Menu({
  products,
  lang,
  cart,
  add,
  setQuantity,
  busy,
  area,
}: {
  products: Product[];
  lang: Language;
  cart: Record<string, number>;
  add: (id: string) => void;
  setQuantity: (id: string, amount: number) => void;
  busy: boolean;
  area: MenuArea;
}) {
  const t = copy[lang];
  const visible = products.filter((p) => area === "all" || area === p.area);
  return (
    <section className="ops-menu" aria-label={t.menu}>
      <div className="ops-product-grid">
        {visible.map((p) => (
          <article key={p.id} className={"ops-product ops-art-" + p.art}>
            <div className="ops-product-image">
              <button
                type="button"
                className="ui-button ui-text ui-full ops-product-art-button"
                data-testid={"add-" + p.id}
                aria-label={t.add + " " + productName(t, p)}
                disabled={busy}
                onClick={() => add(p.id)}
              >
                <ProductArt id={p.id} />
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
      <PhotoCredits products={products} lang={lang} />
    </section>
  );
}
