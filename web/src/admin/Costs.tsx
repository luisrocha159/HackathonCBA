import { useState } from "react";
import { BookOpen, ChevronDown, PencilLine, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PageProps } from "./settings";
import type { State } from "../types";
import {
  percentagePoints,
  cash,
  dateLabel,
  itemName,
  pct,
  priceNote,
  quantity,
} from "./localize";
import { translator, type Language } from "./messages";
import { IngredientSelect } from "./Inventory";
import { DataTable, Heading, Modal, Section } from "./ui";

function MarginChart({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang);
  const data = state.products
    .filter((p) => p.area === "Cocina")
    .map((p) => ({
      label: itemName(lang, p.id, p.name)
        .replace("Silpancho ", "")
        .replace(" Silpancho", ""),
      base: Number(p.baseMargin.toFixed(1)),
      current: Number(p.margin.toFixed(1)),
    }));
  return (
    <Section
      title={t("chart")}
      subtitle={t("chartIntro")}
      tools={<TrendingUp size={21} />}
    >
      <div className="adm-legend">
        <span>
          <i />
          {t("baseMargin")}
        </span>
        <span>
          <i />
          {t("currentMargin")}
        </span>
      </div>
      <div className="adm-chart" role="group" aria-label={t("chart")}>
        <ResponsiveContainer
          width="100%"
          height={202}
          minWidth={0}
          initialDimension={{ width: 360, height: 202 }}
        >
          <BarChart
            data={data}
            barGap={4}
            margin={{ left: 0, right: 8, top: 9, bottom: 2 }}
            accessibilityLayer
          >
            <CartesianGrid
              stroke="var(--line-chart)"
              vertical={false}
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: "var(--muted-chart)" }}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <YAxis
              tickFormatter={(value) => value + "%"}
              tick={{ fontSize: 11, fill: "var(--muted-chart)" }}
              width={47}
              tickLine={false}
              axisLine={false}
              domain={[
                (min: number) => Math.floor(Math.min(0, min) / 10) * 10,
                (max: number) => Math.ceil(max / 10) * 10,
              ]}
            />
            <Tooltip
              formatter={(v) => pct(lang, Number(v))}
              cursor={{ fill: "var(--surface-tint-chart-cursor)" }}
            />
            <Bar
              name={t("baseMargin")}
              dataKey="base"
              fill="var(--accent-chart-base)"
              maxBarSize={35}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              name={t("currentMargin")}
              dataKey="current"
              fill="var(--primary-chart-current)"
              maxBarSize={35}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Section>
  );
}
function Recipes({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang);
  return (
    <Section title={t("recipe")} tools={<BookOpen size={20} />}>
      <div className="adm-recipes">
        {state.products.map((p) => (
          <details key={p.id}>
            <summary>
              <span>
                {itemName(lang, p.id, p.name)}
                <small>
                  {p.recipe.length} {t("ingredients")}
                </small>
              </span>
              <b>{cash(lang, p.cost)}</b>
              <ChevronDown size={17} />
            </summary>
            <div className="adm-recipe-lines">
              {p.recipe.map((r) => (
                <div key={r.ingredientId}>
                  <span>
                    {itemName(lang, r.ingredientId, r.name)}
                    <small>
                      {quantity(lang, r.quantity, r.unit)} ×{" "}
                      {cash(lang, r.unitCost, 4)}
                    </small>
                  </span>
                  <b>{cash(lang, r.subtotal)}</b>
                </div>
              ))}
              <div className="adm-exact">
                <strong>{t("exact")}</strong>
                <b>{cash(lang, p.exactCost, 4)}</b>
              </div>
            </div>
          </details>
        ))}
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
    [id, setId] = useState(state.ingredients[0].id);
  const i = state.ingredients.find((ing) => ing.id === id)!;
  const divisor = i.unit === "unid" ? 1 : 1000,
    unit = i.unit === "g" ? "kg" : i.unit === "ml" ? "L" : t("unit");
  return (
    <Modal
      title={t("updatePrice")}
      help={t("priceHelp")}
      submitLabel={t("savePrice")}
      lang={lang}
      onClose={onClose}
      onSubmit={async (data) => {
        await actions.cambiarPrecio({
          ingredientId: id,
          supplierId: i.supplierId,
          unitCost: Number(data.get("price")) / divisor,
        });
      }}
    >
      <IngredientSelect
        ingredients={state.ingredients}
        id={id}
        setId={setId}
        lang={lang}
      />
      <div className="adm-field-view">
        <small>{t("supplier")}</small>
        <strong>{i.supplier}</strong>
      </div>
      <label className="adm-field">
        {t("newPrice")} (Bs / {unit})
        <input
          key={id}
          name="price"
          type="number"
          defaultValue={i.purchaseUnitCost}
          min={divisor / 10000}
          step={divisor / 10000}
          required
        />
      </label>
    </Modal>
  );
}
export function Costs(props: PageProps) {
  const { state, lang } = props,
    t = translator(lang),
    [open, setOpen] = useState(false);
  return (
    <>
      <Heading title={t("costs")} description={t("costsIntro")}>
        <button
          className="ui-button ui-primary"
          disabled={props.offline}
          onClick={() => setOpen(true)}
        >
          <PencilLine />
          {t("updatePrice")}
        </button>
      </Heading>
      <div className="adm-two">
        <MarginChart state={state} lang={lang} />
        <Recipes state={state} lang={lang} />
      </div>
      <Section title={t("profitability")} subtitle={t("costNotes")}>
        <DataTable
          label={t("profitability")}
          columns={[
            t("product"),
            t("price"),
            t("before"),
            t("after"),
            t("baseMargin"),
            t("currentMargin"),
            t("impact"),
          ]}
        >
          {state.products.map((p) => {
            const delta = p.marginDelta;
            return (
              <tr key={p.id} data-testid={"cost-" + p.id}>
                <th scope="row">
                  {itemName(lang, p.id, p.name)}
                  <small>{p.id}</small>
                </th>
                <td>{cash(lang, p.price)}</td>
                <td>{cash(lang, p.baseCost)}</td>
                <td>
                  <strong>{cash(lang, p.cost)}</strong>
                </td>
                <td>{pct(lang, p.baseMargin)}</td>
                <td>
                  <strong>{pct(lang, p.margin)}</strong>
                </td>
                <td>
                  <span className={"status-chip " + (delta < 0 ? "is-amber" : "")}>
                    {p.exactBaseCost === p.exactCost
                      ? t("noChange")
                      : percentagePoints(lang, delta)}
                  </span>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Section>
      <Section title={t("priceHistory")}>
        <DataTable
          label={t("priceHistory")}
          columns={[
            t("date"),
            t("ingredient"),
            t("supplier"),
            t("unitCost"),
            t("origin"),
          ]}
        >
          {state.prices.map((p) => {
            const i = state.ingredients.find((i) => i.id === p.ingredientId);
            return (
              <tr key={p.id}>
                <td>{dateLabel(lang, p.date)}</td>
                <th scope="row">
                  {i ? itemName(lang, i.id, i.name) : p.ingredientId}
                </th>
                <td>{i?.supplier || p.supplierId}</td>
                <td>
                  {cash(lang, p.unitCost, 4)} /{" "}
                  {i?.unit === "unid" ? t("unit") : i?.unit}
                </td>
                <td>
                  <span
                    className={
                      "status-chip " + (p.referenceOnly ? "is-amber" : "")
                    }
                  >
                    {t(p.origin === "paquete" ? "reference" : "registered")}
                  </span>
                  {p.note && <small>{priceNote(lang, p.id, p.note)}</small>}
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Section>
      {open && <PriceForm {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
