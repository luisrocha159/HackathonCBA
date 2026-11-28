import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  PencilLine,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { Product, State } from "../types";
import { IngredientSelect } from "./Inventory";
import {
  cash,
  dateLabel,
  itemName,
  number,
  pct,
  percentagePoints,
  priceNote,
  quantity,
  term,
} from "./localize";
import { costsText, translator, type Language } from "./messages";
import type { PageProps } from "./settings";
import { Empty, Heading, Modal, Section } from "./ui";
import "./costs.css";

type Price = State["prices"][number];
type PriceGroups = Map<string, Price[]>;

const formatRecipeRate = (lang: Language, price: number, unit: string) =>
  "Bs " + number(lang, price, 3, 4) + "/" + unit;

const nameOf = (lang: Language, product: Product) =>
  itemName(lang, product.id, product.name);

function purchaseBasis(unit: string, unitLabel: string) {
  if (unit === "g") return { unit: "kg", multiplier: 1000 };
  if (unit === "ml") return { unit: "L", multiplier: 1000 };
  return { unit: unit === "unid" ? unitLabel : unit, multiplier: 1 };
}

function groupPrices(prices: Price[]): PriceGroups {
  const groups: PriceGroups = new Map();
  for (const price of prices) {
    const group = groups.get(price.ingredientId) ?? [];
    group.push(price);
    groups.set(price.ingredientId, group);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  }
  return groups;
}

function Compare({
  before,
  after,
  lang,
}: {
  before: string;
  after: string;
  lang: Language;
}) {
  const t = translator(lang);
  return (
    <span className="costs-compare">
      <span>
        <span className="sr-only">{t("base")} </span>
        {before}
      </span>
      <ArrowRight size={15} aria-hidden="true" />
      <strong>
        <span className="sr-only">{t("current")} </span>
        {after}
      </strong>
    </span>
  );
}

function ImpactBadge({ product, lang }: { product: Product; lang: Language }) {
  const t = translator(lang);
  const change =
    product.exactCost !== product.exactBaseCost || product.marginDelta !== 0;
  const tone =
    product.marginDelta < 0
      ? " is-amber"
      : product.marginDelta > 0
        ? " is-green"
        : "";
  return (
    <span
      className={"status-chip costs-delta" + tone}
      data-testid={"delta-" + product.id}
    >
      {change ? percentagePoints(lang, product.marginDelta) : t("noChange")}
    </span>
  );
}

function ProductComparison({
  product,
  lang,
  showPrice = false,
}: {
  product: Product;
  lang: Language;
  showPrice?: boolean;
}) {
  const t = translator(lang),
    labels = costsText(lang);
  return (
    <dl className="costs-product-metrics">
      {showPrice && (
        <div>
          <dt>{t("price")}</dt>
          <dd>
            <strong>{cash(lang, product.price)}</strong>
          </dd>
        </div>
      )}
      <div>
        <dt>{labels("costPerServing")}</dt>
        <dd>
          <Compare
            lang={lang}
            before={cash(lang, product.baseCost)}
            after={cash(lang, product.cost)}
          />
        </dd>
      </div>
      <div>
        <dt>{labels("grossMargin")}</dt>
        <dd>
          <Compare
            lang={lang}
            before={pct(lang, product.baseMargin)}
            after={pct(lang, product.margin)}
          />
        </dd>
      </div>
    </dl>
  );
}

function CostImpact({
  state,
  lang,
  prices,
}: {
  state: State;
  lang: Language;
  prices: PriceGroups;
}) {
  const t = translator(lang),
    labels = costsText(lang);
  const changed = state.ingredients.filter(
    (i) => i.unitCost !== i.baseUnitCost,
  );
  const changedIds = new Set(changed.map((i) => i.id));
  const affected = state.products.filter((p) =>
    p.recipe.some((line) => changedIds.has(line.ingredientId)),
  );
  if (!changed.length) {
    return (
      <section
        className="costs-status costs-status-stable"
        data-testid="costs-stable"
      >
        <CheckCircle2 size={23} aria-hidden="true" />
        <div>
          <h2>{labels("stable")}</h2>
          <p>{labels("editPriceHint")}</p>
        </div>
      </section>
    );
  }
  return (
    <section className="costs-impact" aria-label={labels("impactTitle")}>
      {changed.map((ingredient) => {
        const history = prices.get(ingredient.id) ?? [];
        const match = history.find(
          (price) =>
            price.unitCost === ingredient.unitCost &&
            price.supplierId === ingredient.supplierId,
        );
        const { unit, multiplier } = purchaseBasis(ingredient.unit, t("unit"));
        const rising = ingredient.unitCost > ingredient.baseUnitCost;
        const Icon = rising ? TrendingUp : TrendingDown;
        return (
          <div
            className="costs-status costs-status-change"
            key={ingredient.id}
            data-testid={"cost-change-" + ingredient.id}
          >
            <div className="costs-change-icon">
              <Icon size={24} aria-hidden="true" />
            </div>
            <div>
              <p>{labels(rising ? "increase" : "decrease")}</p>
              <h2>{itemName(lang, ingredient.id, ingredient.name)}</h2>
            </div>
            <div className="costs-change-values">
              <span>
                <Compare
                  lang={lang}
                  before={cash(lang, ingredient.baseUnitCost * multiplier)}
                  after={cash(lang, ingredient.unitCost * multiplier)}
                />
                <span>
                  {" "}
                  {labels("per")} {unit}
                </span>
              </span>
              {match && (
                <time dateTime={match.date}>{dateLabel(lang, match.date)}</time>
              )}
            </div>
          </div>
        );
      })}
      {affected.length > 0 && (
        <ul className="costs-impact-grid">
          {affected.map((product) => (
            <li
              key={product.id}
              className="costs-card costs-impact-card"
              data-testid={"cost-impact-" + product.id}
            >
              <div className="costs-card-head">
                <h3>{nameOf(lang, product)}</h3>
                <ImpactBadge product={product} lang={lang} />
              </div>
              <ProductComparison product={product} lang={lang} />
              <a
                href="#intelligence"
                className="ui-button ui-text costs-suggest"
              >
                {labels("seePriceSuggestion")} <ArrowRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Profitability({
  products,
  lang,
}: {
  products: Product[];
  lang: Language;
}) {
  const t = translator(lang);
  return (
    <Section title={t("profitability")} subtitle={t("costNotes")}>
      <ul className="costs-product-grid">
        {products.map((product) => (
          <li
            className="costs-card"
            key={product.id}
            data-testid={"cost-" + product.id}
          >
            <div className="costs-card-head">
              <div>
                <h3>{nameOf(lang, product)}</h3>
                <small>{term(lang, product.area)}</small>
              </div>
              <ImpactBadge product={product} lang={lang} />
            </div>
            <ProductComparison product={product} lang={lang} showPrice />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function MarginChart({
  products,
  lang,
}: {
  products: Product[];
  lang: Language;
}) {
  const t = translator(lang),
    labels = costsText(lang);
  const ranked = [...products].sort((a, b) => b.margin - a.margin);
  // The common axis only sizes the drawing. Each label uses its margin from the state.
  const minimum = Math.min(
    0,
    ...products.flatMap((p) => [p.margin, p.baseMargin]),
  );
  const scale = minimum + " 0 " + (100 - minimum) + " 1";
  return (
    <Section title={t("chart")} subtitle={labels("chartIntro")}>
      <ul className="costs-chart-legend">
        <li>
          <i className="costs-chart-base" aria-hidden="true" />
          {t("baseMargin")}
        </li>
        <li>
          <i className="costs-chart-current" aria-hidden="true" />
          {t("currentMargin")}
        </li>
      </ul>
      <ol className="costs-chart-list">
        {ranked.map((p) => (
          <li
            key={p.id}
            className="costs-chart-item"
            data-testid={"margin-chart-" + p.id}
          >
            <b>{nameOf(lang, p)}</b>
            <div className="costs-chart-pair">
              {(
                [
                  { value: p.baseMargin, label: t("baseMargin"), tone: "base" },
                  {
                    value: p.margin,
                    label: t("currentMargin"),
                    tone: "current",
                  },
                ] as const
              ).map((bar) => (
                <div className="costs-chart-row" key={bar.tone}>
                  <svg
                    className="costs-chart-track"
                    viewBox={scale}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect
                      className={"costs-chart-" + bar.tone}
                      x={Math.min(0, bar.value)}
                      y="0"
                      width={Math.abs(bar.value)}
                      height="1"
                    />
                    {minimum < 0 && (
                      <line
                        className="costs-chart-zero"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2="1"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </svg>
                  <span>
                    <span className="sr-only">{bar.label} </span>
                    {pct(lang, bar.value)}
                  </span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Recipes({ products, lang }: { products: Product[]; lang: Language }) {
  const t = translator(lang),
    labels = costsText(lang);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const withRecipes = products.filter((p) => p.recipe.length > 0);
  const allOpen =
    withRecipes.length > 0 && withRecipes.every((p) => open.has(p.id));
  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  return (
    <Section
      title={t("recipe")}
      tools={
        <button
          type="button"
          className="ui-button"
          aria-controls="costs-recipes"
          disabled={!withRecipes.length}
          onClick={() =>
            setOpen(new Set(allOpen ? [] : withRecipes.map((p) => p.id)))
          }
        >
          <ChevronDown
            aria-hidden="true"
            className={allOpen ? "costs-rotate" : undefined}
          />
          {labels(allOpen ? "closeAll" : "openAll")}
        </button>
      }
    >
      <div id="costs-recipes" className="costs-recipes">
        {withRecipes.map((p) => (
          <article
            key={p.id}
            className="costs-recipe"
            data-testid={"recipe-" + p.id}
          >
            <h3>
              <button
                type="button"
                className="ui-button ui-text costs-recipe-toggle"
                aria-expanded={open.has(p.id)}
                aria-controls={"costs-breakdown-" + p.id}
                onClick={() => toggle(p.id)}
              >
                <span>{nameOf(lang, p)}</span>
                <ChevronDown aria-hidden="true" />
              </button>
            </h3>
            <div
              className="costs-composition"
              role="img"
              aria-label={labels("recipeCost")}
            >
              {p.recipe.map((line, index) => (
                <span
                  key={line.ingredientId}
                  className={"costs-portion-" + (index % 12)}
                  style={{ flexGrow: line.subtotal }}
                />
              ))}
            </div>
            <div
              className="costs-breakdown"
              id={"costs-breakdown-" + p.id}
              hidden={!open.has(p.id)}
            >
              <ul className="costs-ingredients">
                {p.recipe.map((line, index) => {
                  const changed = line.unitCost !== line.baseCost;
                  const unit = line.unit === "unid" ? t("unit") : line.unit;
                  return (
                    <li
                      key={line.ingredientId}
                      className={
                        "costs-recipe-line" +
                        (changed ? " costs-recipe-change" : "")
                      }
                      data-testid={
                        "recipe-line-" + p.id + "-" + line.ingredientId
                      }
                    >
                      <div>
                        <b>
                          <i
                            className={"costs-portion-" + (index % 12)}
                            aria-hidden="true"
                          />{" "}
                          {itemName(lang, line.ingredientId, line.name)}
                        </b>
                        <small>
                          {quantity(lang, line.quantity, line.unit)}
                        </small>
                      </div>
                      <div className="costs-line-price">
                        {changed ? (
                          <Compare
                            lang={lang}
                            before={formatRecipeRate(lang, line.baseCost, unit)}
                            after={formatRecipeRate(lang, line.unitCost, unit)}
                          />
                        ) : (
                          <span>
                            {cash(lang, line.unitCost, 4)}/{unit}
                          </span>
                        )}
                        <small>
                          {labels("subtotal")}{" "}
                          <strong>{cash(lang, line.subtotal)}</strong>
                        </small>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="costs-exact" data-testid={"exact-" + p.id}>
                <b>{labels("exactCost")}</b>
                <Compare
                  lang={lang}
                  before={cash(lang, p.exactBaseCost, 4)}
                  after={cash(lang, p.exactCost, 4)}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

function PriceHistory({
  state,
  prices,
  lang,
}: {
  state: State;
  prices: PriceGroups;
  lang: Language;
}) {
  const t = translator(lang),
    labels = costsText(lang);
  return (
    <Section title={t("priceHistory")}>
      {prices.size === 0 && <Empty>{labels("noPrices")}</Empty>}
      <div className="costs-history">
        {[...prices]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([id, rows]) => {
            const ingredient = state.ingredients.find((i) => i.id === id);
            const { unit, multiplier } = purchaseBasis(
              ingredient?.unit ?? "unid",
              t("unit"),
            );
            return (
              <section
                className="costs-history-group"
                key={id}
                data-testid={"cost-history-" + id}
              >
                <h3>{itemName(lang, id, ingredient?.name ?? id)}</h3>
                <ul>
                  {rows.map((price, index) => {
                    const previous = rows
                      .slice(index + 1)
                      .find((p) => p.supplierId === price.supplierId);
                    const recordedRise =
                      id === "INS-01" &&
                      price.origin === "registrado" &&
                      previous?.id === "PH-03" &&
                      price.unitCost > previous.unitCost;
                    const highlighted = price.id === "PH-04" || recordedRise;
                    const supplier =
                      state.suppliers.find((s) => s.id === price.supplierId)
                        ?.name ?? price.supplierId;
                    return (
                      <li
                        className={
                          "costs-history-row" +
                          (highlighted ? " costs-history-change" : "")
                        }
                        key={price.id}
                      >
                        <div>
                          {highlighted && (
                            <b>
                              {labels(
                                recordedRise
                                  ? "recordedIncrease"
                                  : "beefIncrease",
                              )}
                            </b>
                          )}
                          {price.origin === "paquete" && <small>{price.id}</small>}
                          <span>{supplier}</span>
                          <time dateTime={price.date}>
                            {dateLabel(lang, price.date)}
                          </time>
                          {price.note && (
                            <small>
                              {priceNote(lang, price.id, price.note)}
                            </small>
                          )}
                        </div>
                        <div className="costs-history-price">
                          <span
                            className={
                              "status-chip" + (highlighted ? " is-amber" : "")
                            }
                          >
                            {price.origin === "paquete"
                              ? labels("package")
                              : t("registered")}
                          </span>
                          {highlighted && previous ? (
                            <Compare
                              lang={lang}
                              before={
                                cash(lang, previous.unitCost * multiplier) +
                                "/" +
                                unit
                              }
                              after={
                                cash(lang, price.unitCost * multiplier) +
                                "/" +
                                unit
                              }
                            />
                          ) : (
                            <strong>
                              {cash(lang, price.unitCost * multiplier)}/{unit}
                            </strong>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
      </div>
    </Section>
  );
}

function PriceForm({
  state,
  lang,
  actions,
  onClose,
}: PageProps & { onClose: () => void }) {
  const t = translator(lang),
    labels = costsText(lang);
  const [id, setId] = useState(state.ingredients[0].id);
  const ingredient =
    state.ingredients.find((i) => i.id === id) ?? state.ingredients[0];
  const { unit, multiplier } = purchaseBasis(ingredient.unit, t("unit"));
  return (
    <Modal
      title={labels("editPrice")}
      help={t("priceHelp")}
      submitLabel={t("savePrice")}
      lang={lang}
      onClose={onClose}
      onSubmit={async (data) => {
        await actions.cambiarPrecio({
          ingredientId: ingredient.id,
          supplierId: ingredient.supplierId,
          unitCost: Number(data.get("price")) / multiplier,
        });
      }}
    >
      <IngredientSelect
        ingredients={state.ingredients}
        id={ingredient.id}
        setId={setId}
        lang={lang}
      />
      <dl className="costs-form-context">
        <div>
          <dt>{t("supplier")}</dt>
          <dd>{ingredient.supplier}</dd>
        </div>
        <div>
          <dt>{labels("activePrice")}</dt>
          <dd>
            <strong>
              {cash(
                lang,
                ingredient.purchaseUnitCost,
                multiplier === 1 ? 4 : 2,
              )}
              /{unit}
            </strong>
          </dd>
        </div>
      </dl>
      <label className="adm-field">
        {labels("newPrice")} (Bs/{unit})
        <input
          key={ingredient.id}
          name="price"
          type="number"
          min={multiplier / 10000}
          step={multiplier / 10000}
          required
        />
      </label>
    </Modal>
  );
}

export function Costs(props: PageProps) {
  const { state, lang, offline } = props;
  const t = translator(lang),
    labels = costsText(lang);
  const [open, setOpen] = useState(false);
  const prices = groupPrices(state.prices);
  return (
    <div className="costs-page">
      <Heading title={t("costs")} description={t("costsIntro")}>
        <button
          type="button"
          className="ui-button ui-primary"
          disabled={offline || !state.ingredients.length}
          onClick={() => setOpen(true)}
        >
          <PencilLine aria-hidden="true" /> {labels("editPrice")}
        </button>
      </Heading>
      <CostImpact state={state} lang={lang} prices={prices} />
      <Profitability products={state.products} lang={lang} />
      <MarginChart products={state.products} lang={lang} />
      <Recipes products={state.products} lang={lang} />
      <PriceHistory state={state} prices={prices} lang={lang} />
      {open && state.ingredients.length > 0 && (
        <PriceForm {...props} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
