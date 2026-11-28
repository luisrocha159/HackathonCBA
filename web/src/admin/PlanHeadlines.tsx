import { useMemo } from "react";
import { ChartNoAxesCombined, ClipboardList, Scale, Tags } from "lucide-react";
import { buildPlan } from "../ai/plan";
import { cash, number, quantity } from "../i18n";
import { planText } from "../i18n/plan";
import type { Lang, State } from "../types";

export const modules = ["demand", "purchases", "prices", "anomalies"] as const;
export type Module = (typeof modules)[number];
export type Plan = ReturnType<typeof buildPlan>;
export const icons = {
  demand: ChartNoAxesCombined,
  purchases: ClipboardList,
  prices: Tags,
  anomalies: Scale,
};
export const labels = {
  demand: "nextClassic",
  purchases: "beefBuy",
  prices: "classicPrice",
  anomalies: "alerts",
} as const;

export function headlineValues(plan: Plan, state: State) {
  const classic = state.products.find((p) => p.id === "PROD-01");
  const projected = plan.demand.products.find((p) => p.id === "PROD-01")?.next;
  return {
    demand: projected?.mean ?? 0,
    p10: projected?.p10,
    p90: projected?.p90,
    purchase:
      plan.purchases.items.find((i) => i.id === "INS-01")?.recommended ?? 0,
    price:
      plan.prices.find((p) => p.id === "PROD-01")?.recommended.price ??
      classic?.price ??
      0,
    anomaly: plan.anomalies.filter((a) => a.flagged).length,
  };
}
export function headlineDisplay(
  values: ReturnType<typeof headlineValues>,
  lang: Lang,
) {
  return {
    demand: number(lang, values.demand, 1),
    purchases: quantity(lang, values.purchase, "g"),
    prices: cash(lang, values.price),
    anomalies: number(lang, values.anomaly),
  };
}
export function CommandPlan({ state, lang }: { state: State; lang: Lang }) {
  const display = useMemo(
    () => headlineDisplay(headlineValues(buildPlan(state), state), lang),
    [state, lang],
  );
  const t = planText(lang);
  return (
    <a
      href="#intelligence"
      className="plan-strip"
      data-testid="ai-command-strip"
      aria-label={t("plan")}
    >
      <strong>{t("plan")}</strong>
      {modules.map((m) => {
        const Icon = icons[m];
        return (
          <span key={m}>
            <Icon size={19} aria-hidden="true" />
            <span>
              <small>{t(labels[m])}</small>
              <b>{display[m]}</b>
            </span>
          </span>
        );
      })}
    </a>
  );
}
