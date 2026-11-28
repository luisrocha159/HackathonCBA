import { forecast } from "./demand.ts";
import { recommend } from "./purchases.ts";
import { pricePlan } from "./prices.ts";
import { anomalyPlan } from "./anomalies.ts";
import { serviceTime, type ModelState } from "./model-state.ts";
export { forecast, recommend, pricePlan, anomalyPlan };
export function buildPlan(state: ModelState, at?: string) {
  const asOf = serviceTime(state, at),
    demand = forecast(state, asOf);
  return {
    asOf,
    demand,
    purchases: recommend(state, 1, asOf, demand),
    prices: pricePlan(state, demand),
    anomalies: anomalyPlan(state, asOf),
  };
}
