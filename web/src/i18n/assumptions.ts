import type { Assumption, Lang, State } from "../types";
import { itemName } from "./catalog";

const groups: Record<string, [string, string, string]> = {
  base: [
    "Venta base",
    "Base sales",
    "Initial estimate for a full weekday. The package contains partial order samples. The owner should calibrate this value.",
  ],
  weight: [
    "Peso del prior",
    "Prior weight",
    "The initial two equivalent shifts moderate the estimate until more shifts close.",
  ],
  profile: [
    "Perfil horario",
    "Hourly profile",
    "Cumulative share of daily sales at this time in Bolivia. Interpolation between hours approximates service pace.",
  ],
  weekend: [
    "Factor de fin de semana",
    "Weekend factor",
    "Greater weekend demand is assumed. The official package does not measure this effect.",
  ],
  life: [
    "Vida útil",
    "Shelf life",
    "Estimated shelf life of a fresh delivery. Check with the supplier and local storage conditions.",
  ],
  lead: [
    "Plazo de reposición",
    "Supplier lead time",
    "Delivery is initially assumed at the start of the next shift. Adjust for this supplier’s agreement.",
  ],
  elasticity: [
    "Elasticidad central",
    "Central elasticity",
    "Constant price elasticity scenario. The official package includes no pricing experiment.",
  ],
  elasticityLow: [
    "Elasticidad mínima",
    "Lower elasticity",
    "Constant price elasticity scenario. The official package includes no pricing experiment.",
  ],
  elasticityHigh: [
    "Elasticidad máxima",
    "Upper elasticity",
    "Constant price elasticity scenario. The official package includes no pricing experiment.",
  ],
  maxIncrease: [
    "Alza máxima por decisión",
    "Maximum price increase",
    "Commercial limit on a single price increase, subject to owner approval.",
  ],
  tolerance: [
    "Tolerancia de conteo",
    "Count tolerance",
    "Acceptable absolute difference in a physical count for this measurement unit.",
  ],
  takeawayShare: [
    "Proporción para llevar",
    "Takeaway share",
    "Share of takeaway dishes when there are no dish sales in completed shifts.",
  ],
  madMultiplier: [
    "Multiplicador MAD",
    "MAD multiplier",
    "Number of robust deviations above the median used to flag unusual waste.",
  ],
};
const englishUnits: Record<string, string> = {
  "unid/jornada": "units/shift",
  jornadas: "shifts",
  fracción: "fraction",
  elasticidad: "elasticity",
  unid: "units",
};
export const assumptionUnit = (lang: Lang, unit: string) =>
  lang === "en" ? (englishUnits[unit] ?? unit) : unit;
export function assumptionCopy(lang: Lang, row: Assumption, state: State) {
  const [group, id] = row.key.split(".");
  const names = groups[group];
  let subject = "";
  if (id) {
    const item = [
      ...state.products,
      ...state.ingredients,
      ...state.suppliers,
    ].find((p) => p.id === id);
    subject = item
      ? itemName(lang, id, item.name)
      : group === "profile"
        ? id.padStart(2, "0") + ":00"
        : assumptionUnit(lang, id);
  }
  return {
    title:
      (names?.[lang === "es" ? 0 : 1] ?? row.key) +
      (subject ? " · " + subject : ""),
    reason:
      lang === "en" ? (names?.[2] ?? row.justification) : row.justification,
    unit: assumptionUnit(lang, row.unit),
  };
}
