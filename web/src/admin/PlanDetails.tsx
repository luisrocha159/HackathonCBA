import type { ReactNode } from "react";
import type { Lang, State } from "../types";
import { cash, itemName, number, pct, quantity, term } from "../i18n";
import { planText } from "../i18n/plan";
import type { Plan } from "./PlanHeadlines";
import { DataTable, Empty } from "./ui";

export function Measures({ values }: { values: [string, ReactNode][] }) {
  return (
    <dl className="plan-measures">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function DemandDetails({ plan, lang }: { plan: Plan; lang: Lang }) {
  const t = planText(lang),
    f = plan.demand;
  const interval = (v: { mean: number; p10: number; p90: number }) => (
    <>
      <span>{number(lang, v.mean, 1)}</span>
      <small>
        {t("likelyFrom")} {number(lang, v.p10)} {t("likelyTo")}{" "}
        {number(lang, v.p90)}
      </small>
    </>
  );
  return (
    <>
      <p>{t("demandMethod")}</p>
      <Measures
        values={[
          [t("sample"), number(lang, f.days)],
          [t("fraction"), pct(lang, f.fraction * 100)],
        ]}
      />
      <DataTable
        label={t("interval")}
        columns={[
          t("product"),
          t("sold"),
          t("remainder") + " · " + t("interval"),
          t("ruleRemaining"),
          t("projected"),
          t("tomorrow") + " · " + t("interval"),
          t("ruleNext"),
          t("demandDiff"),
        ]}
      >
        {f.products.map((p) => (
          <tr key={p.id}>
            <th scope="row">
              {itemName(lang, p.id, p.name)}
              <small>
                {t("prior")} · {number(lang, p.priorMean, 1)} ×{" "}
                {number(lang, p.priorWeight, 1)}
              </small>
              <small>
                {t("historical")} · {number(lang, p.observed)}
              </small>
              <small>
                α {number(lang, p.alpha, 2)} · β {number(lang, p.beta, 2)}
              </small>
            </th>
            <td>{number(lang, p.sold)}</td>
            <td>{interval(p.remaining)}</td>
            <td>{number(lang, p.baselineRemaining)}</td>
            <td>{number(lang, p.projectedClose, 1)}</td>
            <td>{interval(p.next)}</td>
            <td>{number(lang, p.baselineNext)}</td>
            <td>{number(lang, p.next.mean - p.baselineNext, 1)}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
export function PurchaseDetails({
  data,
  lang,
}: {
  data: Plan["purchases"];
  lang: Lang;
}) {
  const t = planText(lang);
  return (
    <>
      <p>{t("purchasesMethod")}</p>
      <DataTable
        label={t("purchases")}
        columns={[
          t("ingredient"),
          t("stock"),
          t("incoming"),
          t("baseline"),
          t("next"),
          t("diff"),
          t("estimate"),
        ]}
      >
        {data.items.map((i) => (
          <tr key={i.id}>
            <th scope="row">
              {itemName(lang, i.id, i.name)}
              <details className="plan-line">
                <summary>{t("calculations")}</summary>
                <Measures
                  values={[
                    [t("demandQty"), quantity(lang, i.demand, i.unit)],
                    [t("shortage"), cash(lang, i.shortageCost, 4)],
                    [t("excess"), cash(lang, i.excessCost, 4)],
                    [t("replacement"), cash(lang, i.replacementPremium, 5)],
                    [
                      t("expiryProbability"),
                      pct(lang, i.expiryProbability * 100),
                    ],
                    [t("critical"), pct(lang, i.criticalRatio * 100)],
                    [t("target"), quantity(lang, i.target, i.unit)],
                    [t("shelfCap"), quantity(lang, i.shelfCap, i.unit)],
                    [
                      t("shelf"),
                      number(lang, i.shelfLife, 1) + " " + t("shifts"),
                    ],
                    [
                      t("lead"),
                      number(lang, i.leadDays, 1) + " " + t("shifts"),
                    ],
                    [
                      t("trend"),
                      cash(lang, i.trend, 6) +
                        "/" +
                        (i.unit === "unid" ? t("units") : i.unit) +
                        "/" +
                        t("shift").toLowerCase(),
                    ],
                  ]}
                />
              </details>
            </th>
            <td>{quantity(lang, i.stock, i.unit)}</td>
            <td>{quantity(lang, i.incoming, i.unit)}</td>
            <td>{quantity(lang, i.traditional, i.unit)}</td>
            <td>
              <b>{quantity(lang, i.recommended, i.unit)}</b>
            </td>
            <td>{quantity(lang, i.difference, i.unit)}</td>
            <td>{cash(lang, i.estimatedCost)}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
export function PriceDetails({
  row,
  lang,
}: {
  row: Plan["prices"][number] | undefined;
  lang: Lang;
}) {
  const t = planText(lang);
  if (!row) return <Empty>{t("noPrice")}</Empty>;
  const scenarios = row.scenarios.some((s) => s.price === row.traditional.price)
    ? row.scenarios
    : [...row.scenarios, row.traditional];
  return (
    <>
      <p>{t("pricesMethod")}</p>
      <Measures
        values={[
          [t("exactCost"), cash(lang, row.exactCost, 4)],
          [
            t("elasticity"),
            number(lang, row.elasticity, 2) +
              " [" +
              number(lang, row.elasticityLow, 2) +
              "–" +
              number(lang, row.elasticityHigh, 2) +
              "]",
          ],
          [t("baseline"), cash(lang, row.traditional.price)],
          [
            t("pricesDiff"),
            cash(lang, row.recommended.price - row.traditional.price),
          ],
        ]}
      />
      <DataTable
        label={t("prices")}
        columns={[
          t("price"),
          t("margin"),
          t("expected"),
          t("profit"),
          t("range"),
        ]}
      >
        {scenarios.map((s) => (
          <tr key={s.price}>
            <th scope="row">
              {cash(lang, s.price)}
              {s.price === row.recommended.price && (
                <small>{t("selected")}</small>
              )}
              {s.price === row.traditional.price && (
                <small>{t("baseline")}</small>
              )}
            </th>
            <td>{pct(lang, s.margin)}</td>
            <td>{number(lang, s.units, 2)}</td>
            <td>{cash(lang, s.profit)}</td>
            <td>
              {cash(lang, s.profitLow)} – {cash(lang, s.profitHigh)}
            </td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
export function AnomalyDetails({
  row,
  lang,
  state,
}: {
  row: Plan["anomalies"][number] | undefined;
  lang: Lang;
  state: State;
}) {
  const t = planText(lang);
  if (!row) return <Empty>{t("noCounts")}</Empty>;
  const stock = state.ingredients.find((i) => i.id === row.ingredientId)!;
  const portion = state.products.find((p) => p.id === row.portionProductId);
  const count = state.counts?.find((c) => c.id === row.countId);
  const show = (v: number) => quantity(lang, v, stock.unit);
  return (
    <>
      <p>{t("anomalyMethod")}</p>
      <Measures
        values={[
          ...(count
            ? ([
                [t("book"), show(count.theoretical)],
                [t("counted"), show(count.physical)],
                [t("status"), term(lang, count.status)],
              ] as [string, string][])
            : []),
          [t("diff"), show(row.difference)],
          [t("stockValue"), cash(lang, row.amountBs)],
          [
            t("portions"),
            portion && row.portions !== null
              ? number(lang, row.portions, 1) +
                " × " +
                itemName(lang, portion.id, portion.name)
              : "—",
          ],
          [t("sample"), number(lang, row.historyDays)],
          [t("median"), show(row.median)],
          ["MAD", show(row.mad)],
          [t("tolerance"), show(row.tolerance)],
          [t("threshold"), show(row.threshold)],
          [t("model"), t(row.flagged ? "flagged" : "normal")],
          [t("ruleAlert"), t(row.traditional ? "yes" : "no")],
        ]}
      />
      {row.flagged && (
        <aside className="plan-hypotheses">
          <b>{t("hypotheses")}</b>
          <p>{t("possibleCauses")}</p>
        </aside>
      )}
    </>
  );
}
