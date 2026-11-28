import type { Lang } from "../types";
import { planText } from "./plan";
const metrics: Record<string, [string, string]> = {
  mae: ["Error absoluto medio", "Mean absolute error"],
  coverage: ["Cobertura P10–P90", "P10–P90 coverage"],
  coldMae: ["Error con pocas jornadas", "Cold-start absolute error"],
  coldCoverage: ["Cobertura con pocas jornadas", "Cold-start coverage"],
  peakMae: ["Error en hora pico", "Peak-hour absolute error"],
  stockoutPlates: [
    "Platos sin vender por faltantes",
    "Dishes missed due to shortages",
  ],
  expiryBs: ["Pérdidas por caducidad", "Spoilage loss"],
  totalCostBs: ["Costo total", "Total cost"],
  grossLow: ["Ganancia con elasticidad mínima", "Profit at low elasticity"],
  grossCentral: [
    "Ganancia con elasticidad central",
    "Profit at central elasticity",
  ],
  grossHigh: ["Ganancia con elasticidad máxima", "Profit at high elasticity"],
  precision: ["Precisión", "Precision"],
  recall: ["Exhaustividad", "Recall"],
  falseAlarms: ["Falsas alarmas", "False alarms"],
};
export const metricName = (lang: Lang, id: string) =>
  metrics[id]?.[lang === "es" ? 0 : 1] ?? id;

export function evaluationSource(
  lang: Lang,
  module: string,
  source: "official" | "synthetic",
) {
  if (source === "synthetic") return planText(lang)("synthetic");
  if (module === "prices")
    return lang === "es"
      ? "Caso oficial + supuestos"
      : "Official case + assumptions";
  return planText(lang)("official");
}
