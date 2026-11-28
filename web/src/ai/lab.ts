// Both policies receive the same dated cases. Only the simulator sees unfilled demand and labels.
import officialData from "../../../tests/fixtures/compra-oficial.json" with { type: "json" };
import demandCase from "../../../tests/fixtures/casos-ia/demanda.json" with { type: "json" };
import buyingCase from "../../../tests/fixtures/casos-ia/compras.json" with { type: "json" };
import pricingCase from "../../../tests/fixtures/casos-ia/precios.json" with { type: "json" };
import anomalyCase from "../../../tests/fixtures/casos-ia/anomalias.json" with { type: "json" };
import { generateSeries } from "../../../tests/fixtures/casos-ia/serie.ts";
import { forecast, recommend, pricePlan, anomalyPlan } from "./plan.ts";
import {
  addDays,
  parameters,
  profileFraction,
  type ModelState,
} from "./model-state.ts";
type Day = ReturnType<typeof generateSeries>[number];
type Sale = Day["orders"][number];
const round = (v: number) => Number(v.toFixed(4));
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const timestamp = (date: string, clock: string) =>
  date + "T" + clock + ":00-04:00";
export const officialCase = () => structuredClone(officialData) as ModelState;
function blankState() {
  const state = officialCase();
  state.orders = [];
  state.closedDays = [];
  state.wastes = [];
  state.prices = [];
  return state;
}
function recordSales(state: ModelState, day: Day, sales: Sale[]) {
  // Combine observations only within the same observation time and mode.
  for (const early of [true, false])
    for (const takeaway of [true, false]) {
      const counts = state.products.map(() => 0);
      for (const s of sales)
        if (s.early === early && s.takeaway === takeaway) counts[s.product]++;
      const items = state.products.flatMap((p, index) =>
        counts[index]
          ? [{ productId: p.id, area: p.area, quantity: counts[index] }]
          : [],
      );
      if (items.length)
        state.orders.push({
          businessDay: day.date,
          createdAt: timestamp(day.date, early ? "12:20" : "18:30"),
          mode: takeaway ? "llevar" : "mesa",
          status: "Entregado",
          items,
        });
    }
}
function evaluateDemand(series: Day[]) {
  const state = blankState();
  const points = [];
  for (const day of series) {
    state.businessDay = day.date;
    recordSales(
      state,
      day,
      day.orders.filter((o) => o.early),
    );
    for (const clock of ["00:00", "12:25"]) {
      const prediction = forecast(state, timestamp(day.date, clock));
      for (const [idx, p] of prediction.products.entries()) {
        const actual = day.orders.filter(
          (s) => s.product === idx && (clock === "00:00" || !s.early),
        ).length;
        points.push({
          date: day.date,
          clock,
          id: p.id,
          closed: prediction.days,
          actual,
          mean: p.remaining.mean,
          p10: p.remaining.p10,
          p90: p.remaining.p90,
          traditional: p.baselineRemaining,
        });
      }
    }
    recordSales(
      state,
      day,
      day.orders.filter((o) => !o.early),
    );
    state.closedDays!.push(day.date);
  }
  return points;
}
type Lot = { quantity: number; expires: number; unitCost: number };
function simulatePurchases(
  series: Day[],
  policy: "model" | "traditional",
  assumptions?: ModelState["assumptions"],
) {
  const state = blankState();
  state.assumptions = assumptions;
  const get = parameters(state);
  const stock: Lot[][] = state.ingredients.map((i, index) => [
    {
      quantity: buyingCase.openingStock[index],
      expires: get("life." + i.id),
      unitCost: i.baseUnitCost,
    },
  ]);
  const pipeline: {
    arrives: number;
    ingredient: number;
    quantity: number;
    unitCost: number;
  }[] = [];
  const days = [];
  for (const [d, day] of series.entries()) {
    state.businessDay = day.date;
    // The new beef quote becomes visible only on its effective date.
    const after = d >= buyingCase.beefRiseIndex;
    const beef = state.ingredients[0];
    beef.unitCost = after
      ? buyingCase.beefCostAfter
      : buyingCase.beefCostBefore;
    if (d === 0 || d === buyingCase.beefRiseIndex)
      state.prices!.push({
        date: day.date,
        unitCost: beef.unitCost,
        ingredientId: beef.id,
        referenceOnly: 0,
      });
    for (const [p, index] of state.products.map((p, i) => [p, i] as const))
      p.exactCost = after
        ? officialData.products[index].exactCost
        : p.exactBaseCost;
    for (const delivery of pipeline.filter((p) => p.arrives === d))
      stock[delivery.ingredient].push({
        quantity: delivery.quantity,
        unitCost: delivery.unitCost,
        expires: d + get("life." + state.ingredients[delivery.ingredient].id),
      });
    const inventory = (index: number) =>
      stock[index].reduce((s, lot) => s + lot.quantity, 0);
    const sold: Sale[] = [];
    let stockoutPlates = 0,
      stockoutDrinks = 0,
      lostMargin = 0,
      expiryBs = 0;
    for (const s of day.orders) {
      const p = state.products[s.product];
      const use = p.recipe.map((r) => ({
        index: state.ingredients.findIndex((i) => i.id === r.ingredientId),
        amount: r.quantity,
      }));
      const takeaway = s.takeaway && p.area === "Cocina";
      if (takeaway) use.push({ index: stock.length - 1, amount: 1 });
      if (use.some((r) => inventory(r.index) < r.amount)) {
        if (p.area === "Cocina") stockoutPlates++;
        else stockoutDrinks++;
        lostMargin +=
          p.price -
          p.exactCost -
          (takeaway ? state.ingredients.at(-1)!.unitCost : 0);
        continue;
      }
      for (const r of use) {
        let remaining = r.amount;
        for (const lot of stock[r.index]) {
          const consumed = Math.min(remaining, lot.quantity);
          lot.quantity -= consumed;
          remaining -= consumed;
          if (!remaining) break;
        }
      }
      sold.push(s);
    }
    recordSales(state, day, sold);
    for (const [i, lots] of stock.entries()) {
      for (const lot of lots)
        if (lot.expires <= d + 1) expiryBs += lot.quantity * lot.unitCost;
      stock[i] = lots.filter((l) => l.expires > d + 1 && l.quantity > 0);
      state.ingredients[i].stock = inventory(i);
    }
    state.purchases = pipeline
      .filter((p) => p.arrives > d)
      .map((p, id) => ({
        id,
        status: "Pendiente",
        items: [
          {
            ingredientId: state.ingredients[p.ingredient].id,
            quantity: p.quantity,
          },
        ],
      }));
    const plan = recommend(state, 1, timestamp(day.date, "23:00"));
    for (const [i, line] of plan.items.entries()) {
      const quantity = policy === "model" ? line.recommended : line.traditional;
      if (quantity > 0)
        pipeline.push({
          arrives: d + line.leadDays,
          ingredient: i,
          quantity,
          unitCost: line.unitCost,
        });
    }
    state.closedDays!.push(day.date);
    days.push({
      date: day.date,
      requested: day.orders.length,
      sold: sold.length,
      stockoutPlates,
      stockoutDrinks,
      lostMargin,
      expiryBs,
      totalCostBs: lostMargin + expiryBs,
    });
  }
  return days;
}
export function comparePurchases(
  assumptions?: ModelState["assumptions"],
  series = generateSeries(),
) {
  return {
    model: simulatePurchases(series, "model", assumptions),
    traditional: simulatePurchases(series, "traditional", assumptions),
  };
}
function evaluateAnomalies() {
  const state = blankState(),
    date = anomalyCase.initialDay;
  state.businessDay = date;
  const beef = state.ingredients.find(
    (i) => i.id === anomalyCase.ingredientId,
  )!;
  state.wastes = anomalyCase.historyGrams.map((quantity, index) => ({
    ingredientId: beef.id,
    quantity,
    date: addDays(date, index - anomalyCase.historyGrams.length),
  }));
  state.closedDays = state.wastes.map((w) => w.date);
  const history = state.wastes,
    at = timestamp(date, "12:25");
  const cases = [];
  for (const kind of ["counts", "waste"] as const) {
    for (const [stock, change, label] of anomalyCase[kind]) {
      if (
        typeof stock !== "number" ||
        typeof change !== "number" ||
        typeof label !== "boolean"
      )
        throw new TypeError("Caso anómalo inválido.");
      state.counts = [];
      state.wastes = [...history];
      beef.stock = stock;
      if (kind === "counts")
        state.counts.push({
          id: 1,
          ingredientId: beef.id,
          physical: stock + change,
          theoretical: stock,
          difference: change,
          unitCost: beef.unitCost,
          businessDay: date,
          createdAt: at,
          status: "Pendiente",
        });
      else {
        state.wastes.push({
          ingredientId: beef.id,
          quantity: change,
          date: at,
        });
        beef.stock -= change;
      }
      const detection = anomalyPlan(state, at)[0];
      cases.push({
        kind,
        stock,
        change,
        label,
        model: detection.flagged,
        traditional: detection.traditional,
        threshold: detection.threshold,
      });
    }
  }
  return cases;
}
export function evaluateLab() {
  const series = generateSeries(),
    points = evaluateDemand(series),
    cold = points.filter((p) => p.closed < 3);
  const rows: {
    module: string;
    metric: string;
    source: string;
    cases: number;
    model: number | null;
    traditional: number | null;
    difference: number | null;
    unit: string;
  }[] = [];
  function row(
    module: string,
    metric: string,
    source: string,
    cases: number,
    model: number,
    traditional: number | null,
    unit: string,
  ) {
    rows.push({
      module,
      metric,
      source,
      cases,
      model: round(model),
      traditional: traditional === null ? null : round(traditional),
      difference: traditional === null ? null : round(model - traditional),
      unit,
    });
  }
  for (const [data, mae, coverage] of [
    [points, "mae", "coverage"],
    [cold, "coldMae", "coldCoverage"],
  ] as const) {
    row(
      "demand",
      mae,
      "synthetic",
      data.length,
      mean(data.map((p) => Math.abs(p.actual - p.mean))),
      mean(data.map((p) => Math.abs(p.actual - p.traditional))),
      "unid",
    );
    row(
      "demand",
      coverage,
      "synthetic",
      data.length,
      100 *
        mean(data.map((p) => Number(p.actual >= p.p10 && p.actual <= p.p90))),
      null,
      "%",
    );
  }
  const official = officialCase(),
    morning = forecast(official, timestamp(official.businessDay, "00:00"));
  const noon = forecast(official, pricingCase.asOf);
  const frac = profileFraction(pricingCase.asOf, parameters(official));
  const peak = noon.products.map((p, index) => {
    const m = morning.products[index];
    const predicted = m.remaining.mean * frac;
    // Repeating the previous day's schedule gives zero units before 12:25 in the package.
    return {
      id: p.id,
      actual: p.sold,
      model: predicted,
      traditional: p.baselineNext - p.baselineRemaining,
    };
  });
  row(
    "demand",
    "peakMae",
    "official",
    peak.length,
    mean(peak.map((p) => Math.abs(p.actual - p.model))),
    mean(peak.map((p) => Math.abs(p.actual - p.traditional))),
    "unid",
  );
  const buying = comparePurchases(official.assumptions, series);
  for (const metric of ["stockoutPlates", "expiryBs", "totalCostBs"] as const) {
    const sum = (method: keyof typeof buying) =>
      buying[method].reduce((s, d) => s + d[metric], 0);
    row(
      "purchases",
      metric,
      "synthetic",
      series.length,
      sum("model"),
      sum("traditional"),
      metric === "stockoutPlates" ? "platos" : "Bs",
    );
  }
  const prices = pricePlan(official, noon);
  for (const [metric, key] of [
    ["grossLow", "profitLow"],
    ["grossCentral", "profit"],
    ["grossHigh", "profitHigh"],
  ] as const) {
    row(
      "prices",
      metric,
      "official",
      prices.length,
      prices.reduce((s, p) => s + p.recommended[key], 0),
      prices.reduce((s, p) => s + p.traditional[key], 0),
      "Bs",
    );
  }
  const { elasticityLow, elasticityHigh } = prices[0];
  const elasticityCurve = Array.from({ length: 21 }, (_, i) => {
    const e = elasticityLow + (i * (elasticityHigh - elasticityLow)) / 20;
    const sum = (method: "recommended" | "traditional") =>
      prices.reduce((s, p) => {
        const price = p[method].price;
        return (
          s +
          (price - p.exactCost) *
            p.baseUnits *
            Math.pow(price / p.currentPrice, e)
        );
      }, 0);
    return {
      elasticity: round(e),
      model: round(sum("recommended")),
      traditional: round(sum("traditional")),
    };
  });
  const anomalyCases = evaluateAnomalies();
  function confusion(method: "model" | "traditional") {
    const tp = anomalyCases.filter((c) => c[method] && c.label).length,
      fp = anomalyCases.filter((c) => c[method] && !c.label).length;
    const fn = anomalyCases.filter((c) => !c[method] && c.label).length;
    return {
      tp,
      fp,
      fn,
      tn: anomalyCases.length - tp - fp - fn,
      precision: (100 * tp) / (tp + fp),
      recall: (100 * tp) / (tp + fn),
      falseAlarms: fp,
    };
  }
  const matrix = {
    model: confusion("model"),
    traditional: confusion("traditional"),
  };
  for (const metric of ["precision", "recall", "falseAlarms"] as const)
    row(
      "anomalies",
      metric,
      "synthetic",
      anomalyCases.length,
      matrix.model[metric],
      matrix.traditional[metric],
      metric === "falseAlarms" ? "casos" : "%",
    );
  return {
    seed: demandCase.seed,
    rows,
    protocol: {
      demand:
        demandCase.protocol +
        " Origen móvil a apertura y 12:25, horizonte restante al cierre. Arranque: cero a dos jornadas anteriores. Regla: ventas del mismo tramo de la jornada anterior, cero sin precedente. La regla puntual carece de intervalo.",
      official:
        "El bloque oficial solo mide unidades acumuladas hasta 12:25, pronosticadas antes de abrir. El cierre del 28/11 no se conoce.",
      buying: buyingCase.protocol,
      prices: pricingCase.protocol,
      anomalies: anomalyCase.protocol,
      limits:
        "Evaluación sintética, excepto el bloque de pedidos y los costos y precios del caso oficial. La utilidad de las alternativas de precios está condicionada a la elasticidad supuesta. Las métricas no establecen impacto operativo real.",
    },
    peak,
    buying,
    priceCases: prices.map(
      ({
        id,
        baseMargin,
        baseUnits,
        currentPrice,
        exactCost,
        baseCost,
        capBinding,
        uncappedPrice,
        recommended,
        traditional,
      }) => ({
        id,
        baseMargin,
        baseUnits,
        currentPrice,
        exactCost,
        baseCost,
        capBinding,
        uncappedPrice,
        recommended,
        traditional,
      }),
    ),
    elasticityCurve,
    confusion: matrix,
    anomalyCases,
    demandCases: points.map((p) => ({ ...p, mean: round(p.mean) })),
  };
}
