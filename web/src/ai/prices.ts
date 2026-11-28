import { forecast } from "./demand.ts";
import { parameters, type ModelState } from "./model-state.ts";
export function pricePlan(state: ModelState, demand = forecast(state)) {
  const get = parameters(state),
    elasticity = get("elasticity"),
    elasticityLow = get("elasticityLow"),
    elasticityHigh = get("elasticityHigh");
  return state.products
    .filter((p) => p.exactCost > p.exactBaseCost)
    .map((p) => {
      const baseUnits = demand.products.find((d) => d.id === p.id)!.next.mean;
      const scenario = (price: number) => {
        const projected = (e: number) =>
          baseUnits * Math.pow(price / p.price, e);
        const profitAt = (e: number) => (price - p.exactCost) * projected(e);
        const ends = [profitAt(elasticityLow), profitAt(elasticityHigh)];
        return {
          price,
          margin: 100 * (1 - p.exactCost / price),
          units: projected(elasticity),
          profit: profitAt(elasticity),
          profitLow: Math.min(...ends),
          profitHigh: Math.max(...ends),
        };
      };
      const lastChange = state.salePrices
        ?.filter((h) => h.productId === p.id)
        .sort((a, b) => b.id - a.id)[0];
      const newCostIncrease =
        p.exactCost > (lastChange?.exactCost ?? p.exactBaseCost);
      const scenarios = Array.from(
        { length: (newCostIncrease ? Math.floor(get("maxIncrease")) : 0) + 1 },
        (_, step) => scenario(p.price + step),
      );
      const recommended = scenarios.reduce((best, s) =>
        s.profit > best.profit ? s : best,
      );
      // With e < −1 the continuous maximizer of (P − C) × P^e is eC/(e+1).
      // Keep the same whole-Bs grid as the capped recommendation.
      let uncappedPrice: number | null = null;
      if (elasticity < -1) {
        const optimum = (elasticity * p.exactCost) / (elasticity + 1);
        const lower = p.price + Math.max(0, Math.floor(optimum - p.price));
        uncappedPrice =
          scenario(lower + 1).profit > scenario(lower).profit
            ? lower + 1
            : lower;
      }
      const capBinding =
        newCostIncrease &&
        baseUnits > 0 &&
        (uncappedPrice === null || uncappedPrice > recommended.price);
      const traditional = scenario(
        Math.ceil(p.exactCost / (1 - p.baseMargin / 100) - 1e-10),
      );
      return {
        id: p.id,
        name: p.name,
        currentPrice: p.price,
        exactCost: p.exactCost,
        baseCost: p.exactBaseCost,
        capBinding,
        uncappedPrice,
        baseMargin: p.baseMargin,
        baseUnits,
        elasticity,
        elasticityLow,
        elasticityHigh,
        recommended,
        traditional,
        scenarios,
      };
    });
}
