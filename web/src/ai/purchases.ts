import { forecast, predictive } from "./demand.ts";
import {
  addDays,
  localDateTime,
  parameters,
  weekendExposure,
  type ModelState,
} from "./model-state.ts";
export { forecast };
export type { ModelState };

const sampleCount = 256;
const primes = [2, 3, 5, 7, 11];
// Independent Halton dimensions approximate the distribution of the recipe-weighted sum.
function halton(index: number, base: number) {
  let result = 0,
    weight = 1;
  while (index > 0) {
    weight /= base;
    result += (index % base) * weight;
    index = Math.floor(index / base);
  }
  return result;
}
export function recommend(
  state: ModelState,
  horizon = 1,
  at?: string,
  prediction = forecast(state, at),
) {
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 7)
    throw new RangeError("Horizonte inválido: de 1 a 7 jornadas.");
  const get = parameters(state),
    asOf = localDateTime(prediction.asOf);
  const history = state.orders.filter(
    (o) => prediction.dates.includes(o.businessDay) && o.status !== "Cancelado",
  );
  const plates = (orders: ModelState["orders"]) =>
    orders
      .flatMap((o) => o.items)
      .filter((i) => i.area === "Cocina")
      .reduce((s, i) => s + i.quantity, 0);
  const historicalPlates = plates(history);
  const share = historicalPlates
    ? plates(history.filter((o) => o.mode === "llevar")) / historicalPlates
    : get("takeawayShare");
  const pending = state.purchases.filter((p) => p.status === "Pendiente");
  const exposure = (futureDays: number) => {
    let sum = prediction.todayFactor * (1 - prediction.fraction);
    for (let d = 1; d <= futureDays; d++)
      sum += weekendExposure(addDays(state.businessDay, d), get("weekend"));
    return sum;
  };
  const sampleCache = new Map<number, number[][]>();
  const items = state.ingredients.map((i) => {
    const incoming = pending
      .flatMap((p) => p.items)
      .filter((l) => l.ingredientId === i.id)
      .reduce((s, l) => s + l.quantity, 0);
    const shelfLife = get("life." + i.id),
      leadDays = get("lead." + i.supplierId);
    const period = leadDays + horizon - 1,
      window = exposure(period);
    if (!sampleCache.has(period))
      sampleCache.set(
        period,
        prediction.products.map((p, index) => {
          const dist = predictive(p.alpha, p.beta, window);
          return Array.from({ length: sampleCount }, (_, s) =>
            dist.quantile(halton(s + 1, primes[index])),
          );
        }),
      );
    const samples = Array<number>(sampleCount).fill(0);
    let demand = 0,
      lostMargin = 0,
      shelfDemand = 0;
    const deliveryExposure =
      exposure(leadDays + shelfLife - 1) - exposure(leadDays - 1);
    for (const [index, p] of state.products.entries()) {
      const packaging = i.id === "INS-13" && p.area === "Cocina";
      const recipe = packaging
        ? 1
        : (p.recipe.find((l) => l.ingredientId === i.id)?.quantity ?? 0);
      if (!recipe) continue;
      const rate =
        prediction.products[index].alpha / prediction.products[index].beta;
      const use = packaging ? share : 1;
      demand += rate * window * use * recipe;
      lostMargin +=
        rate *
        window *
        use *
        Math.max(0, p.price - p.exactCost - (packaging ? i.unitCost : 0));
      // Hard unit cap for newly delivered goods over their useful lifetime.
      shelfDemand += rate * deliveryExposure * use * recipe;
      const draws = sampleCache.get(period)![index];
      // Binomial thinning of a Poisson process scales its exposure by the takeaway share.
      const takeaways = packaging
        ? predictive(
            prediction.products[index].alpha,
            prediction.products[index].beta,
            window * share,
          )
        : null;
      for (let s = 0; s < sampleCount; s++) {
        const quantity = takeaways
          ? takeaways.quantile(halton(s + 1, primes[index]))
          : draws[s];
        samples[s] += quantity * recipe;
      }
    }
    const seen = (state.prices ?? [])
      .filter(
        (p) =>
          p.ingredientId === i.id &&
          !p.referenceOnly &&
          localDateTime(p.date) <= asOf,
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const first = seen[0],
      last = seen.at(-1);
    const elapsed =
      first && last
        ? (Date.parse(last.date) - Date.parse(first.date)) / 86_400_000
        : 0;
    const trend =
      first && last && elapsed > 0
        ? (last.unitCost - first.unitCost) / Math.max(1, elapsed)
        : 0;
    const shortageCost = demand ? lostMargin / demand : 0;
    const expiryProbability = 1 - Math.exp(-horizon / shelfLife);
    const excessCost = i.unitCost * expiryProbability;
    // A rising replacement cost increases the opportunity cost of being short on delivery.
    const replacementPremium = Math.max(0, trend * leadDays);
    const underage = shortageCost + replacementPremium;
    const criticalRatio =
      underage + excessCost ? underage / (underage + excessCost) : 0;
    samples.sort((a, b) => a - b);
    const target =
      criticalRatio > 0
        ? samples[Math.max(0, Math.ceil(criticalRatio * sampleCount) - 1)]
        : 0;
    const shelfCap = Math.floor(shelfDemand);
    const traditional = Math.max(0, i.minStock - i.stock - incoming);
    const recommended = Math.max(
      0,
      Math.min(target, shelfCap) - i.stock - incoming,
    );
    return {
      id: i.id,
      name: i.name,
      unit: i.unit,
      stock: i.stock,
      minStock: i.minStock,
      unitCost: i.unitCost,
      incoming,
      demand,
      traditional,
      recommended,
      estimatedCost: Math.round(recommended * i.unitCost * 100) / 100,
      priceChange: (i.unitCost / i.baseUnitCost - 1) * 100,
      urgency: i.stock < i.minStock ? "Hoy" : "Próxima jornada",
      explanation: "Q = max(0, min(F⁻¹(r), L) − S − P)",
      criticalRatio,
      shortageCost,
      excessCost,
      replacementPremium,
      expiryProbability,
      shelfLife,
      leadDays,
      trend,
      target,
      shelfCap,
      difference: recommended - traditional,
    };
  });
  return {
    model: "Newsvendor",
    horizon,
    businessDay: state.businessDay,
    forecast: prediction,
    items,
    total:
      Math.round(items.reduce((sum, i) => sum + i.estimatedCost, 0) * 100) /
      100,
    method:
      "Gamma–Poisson × recetas; cuantil según costos de faltante y exceso.",
    traditionalMethod:
      "Reponer al mínimo descontando existencias y compras pendientes.",
    warning: "Revisar supuestos, caducidad y plazos antes de aprobar.",
    takeawayShare: share,
    snapshot: state.ingredients
      .map((i): [string, number, number] => [i.id, i.stock, i.unitCost])
      .sort(([a], [b]) => a.localeCompare(b)),
    purchaseSnapshot: pending.map((p) => p.id).sort((a, b) => b - a),
  };
}
