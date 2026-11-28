import {
  localDateTime,
  parameters,
  serviceTime,
  serviceStamp,
  type ModelState,
} from "./model-state.ts";
export function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
export function anomalyPlan(state: ModelState, at?: string) {
  const asOf = localDateTime(serviceTime(state, at)),
    get = parameters(state);
  const wastes = state.wastes ?? [];
  function assess(
    id: string,
    kind: "count" | "waste",
    ingredientId: string,
    difference: number,
    theoretical: number,
    unitCost: number,
    cutoff: string,
    countId: number | null,
    status: string,
    wasteId: string | null = null,
  ) {
    const ingredient = state.ingredients.find((i) => i.id === ingredientId)!;
    const before = cutoff.slice(0, 10);
    const historical = new Map<string, number>();
    // Closed days with no recorded loss are genuine zero-loss days. Also retain older
    // dated waste records even when the sales package does not cover those days.
    for (const d of state.closedDays ?? [])
      if (d < before) historical.set(d, 0);
    for (const w of wastes) {
      const day = serviceStamp(w.date, w.businessDay).slice(0, 10);
      if (day < before && w.ingredientId === ingredientId)
        historical.set(day, (historical.get(day) ?? 0) + w.quantity);
    }
    const values = [...historical.values()],
      center = median(values),
      mad = median(values.map((x) => Math.abs(x - center)));
    const tolerance = get("tolerance." + ingredient.unit);
    // Recorded waste is already in book stock. An unexplained count discrepancy
    // is centered on zero; historical loss dispersion measures operational noise.
    const threshold =
      (kind === "waste" ? center : 0) +
      Math.max(tolerance, get("madMultiplier") * 1.4826 * mad);
    const product = state.products.find((p) =>
      p.recipe.some((r) => r.ingredientId === ingredientId),
    );
    const portion = product?.recipe.find(
      (r) => r.ingredientId === ingredientId,
    )?.quantity;
    return {
      id,
      kind,
      countId,
      wasteId,
      status,
      ingredientId,
      difference,
      theoretical,
      amountBs: Math.abs(difference) * unitCost,
      portions: portion ? Math.abs(difference) / portion : null,
      portionProductId: product?.id ?? null,
      tolerance,
      median: center,
      mad,
      threshold,
      flagged: Math.abs(difference) > threshold,
      traditional: Math.abs(difference) > 0.1 * theoretical,
      historyDays: values.length,
    };
  }
  const records = (state.counts ?? [])
    .filter(
      (c) =>
        c.businessDay === state.businessDay &&
        serviceStamp(c.createdAt, c.businessDay) <= asOf,
    )
    .map((c) =>
      assess(
        "count-" + c.id,
        "count",
        c.ingredientId,
        c.difference,
        c.theoretical,
        c.unitCost,
        serviceStamp(c.createdAt, c.businessDay),
        c.id,
        c.status,
      ),
    );
  for (const i of state.ingredients) {
    const today = wastes.filter(
      (w) =>
        w.ingredientId === i.id &&
        serviceStamp(w.date, w.businessDay).startsWith(state.businessDay) &&
        serviceStamp(w.date, w.businessDay) <= asOf,
    );
    if (today.length) {
      const loss = today.reduce((s, w) => s + w.quantity, 0);
      records.push(
        assess(
          "waste-" + state.businessDay + "-" + i.id,
          "waste",
          i.id,
          -loss,
          i.stock + loss,
          i.unitCost,
          asOf,
          null,
          "",
          today.at(0)?.id ?? null,
        ),
      );
    }
  }
  return records;
}
