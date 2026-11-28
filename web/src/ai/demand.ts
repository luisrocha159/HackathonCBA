import {
  addDays,
  localDateTime,
  parameters,
  profileFraction,
  serviceTime,
  weekendExposure,
  type ModelState,
} from "./model-state.ts";

/** Negative-binomial predictive CDF. Starting at the mode avoids underflow in the tails. */
export function predictive(alpha: number, beta: number, exposure: number) {
  const mean = (alpha * exposure) / beta;
  if (!exposure) return { mean: 0, quantile: (_p: number) => 0 };
  const mode = Math.max(0, Math.floor(((alpha - 1) * exposure) / beta));
  const q = exposure / (beta + exposure);
  const weights: number[] = [];
  weights[mode] = 1;
  for (let k = mode; k > 0; k--)
    weights[k - 1] = (weights[k] * k) / ((alpha + k - 1) * q);
  let mass = weights.reduce((s, v) => s + v, 0);
  for (let k = mode; ; k++) {
    const next = (weights[k] * (alpha + k) * q) / (k + 1);
    // The remaining right tail is bounded by a geometric series with this ratio.
    const ratio = Math.max(q, ((alpha + k + 1) * q) / (k + 2));
    if (ratio < 1 && next / (1 - ratio) < 1e-11 * mass) break;
    weights.push(next);
    mass += next;
  }
  let cumulative = 0;
  const cdf = weights.map((w) => (cumulative += w / mass));
  return {
    mean,
    quantile: (p: number) => {
      let lo = 0,
        hi = cdf.length - 1;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (cdf[mid] >= p) hi = mid;
        else lo = mid + 1;
      }
      return lo;
    },
  };
}
function interval(alpha: number, beta: number, exposure: number) {
  const dist = predictive(alpha, beta, exposure);
  return { mean: dist.mean, p10: dist.quantile(0.1), p90: dist.quantile(0.9) };
}
export function forecast(state: ModelState, at?: string) {
  const asOf = serviceTime(state, at),
    local = localDateTime(asOf),
    get = parameters(state);
  const closed =
    state.closedDays ??
    state.orders
      .filter((o) => o.status === "Entregado")
      .map((o) => o.businessDay);
  const dates = [
    ...new Set(closed.filter((day) => day < state.businessDay)),
  ].sort();
  const closedSet = new Set(dates);
  const usable = state.orders.filter((o) => o.status !== "Cancelado");
  const historical = usable.filter((o) => closedSet.has(o.businessDay));
  const live = usable.filter(
    (o) =>
      o.businessDay === state.businessDay &&
      localDateTime(o.createdAt).slice(11) <= local.slice(11),
  );
  const fraction = profileFraction(asOf, get),
    weekend = get("weekend");
  const todayFactor = weekendExposure(state.businessDay, weekend);
  const nextFactor = weekendExposure(addDays(state.businessDay, 1), weekend);
  const pastExposure = dates.reduce(
    (sum, day) => sum + weekendExposure(day, weekend),
    0,
  );
  const products = state.products.map((p) => {
    const count = (orders: ModelState["orders"]) =>
      orders.reduce(
        (sum, o) =>
          sum +
          o.items
            .filter((i) => i.productId === p.id)
            .reduce((n, i) => n + i.quantity, 0),
        0,
      );
    const priorMean = get("base." + p.id),
      priorWeight = get("weight." + p.id);
    const observed = count(historical),
      sold = count(live);
    const alpha = priorMean * priorWeight + observed + sold;
    const beta = priorWeight + pastExposure + todayFactor * fraction;
    const remaining = interval(alpha, beta, todayFactor * (1 - fraction)),
      next = interval(alpha, beta, nextFactor);
    const previous = historical.filter((o) => o.businessDay === dates.at(-1));
    const baselineNext = fraction === 1 ? sold : count(previous);
    const baselineRemaining = count(
      previous.filter(
        (o) => localDateTime(o.createdAt).slice(11) > local.slice(11),
      ),
    );
    return {
      id: p.id,
      name: p.name,
      priorMean,
      priorWeight,
      observed,
      sold,
      alpha,
      beta,
      remaining,
      next,
      baselineNext,
      baselineRemaining,
      projectedClose: sold + remaining.mean,
      mean: next.mean,
      upper: next.p90,
      baseline: baselineNext,
    };
  });
  return {
    model: "Gamma–Poisson",
    asOf,
    days: dates.length,
    dates,
    fraction,
    todayFactor,
    nextFactor,
    pastExposure,
    confidence: "Sin calibración local",
    products,
  };
}
