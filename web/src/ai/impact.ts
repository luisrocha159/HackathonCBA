import seed from "./assumptions.json" with { type: "json" };
import countCase from "../../../tests/fixtures/casos-ia/anomalias.json" with { type: "json" };
import { anomalyPlan } from "./anomalies.ts";
import { forecast } from "./demand.ts";
import { comparePurchases, officialCase } from "./lab.ts";
import { addDays, parameters, type ModelState } from "./model-state.ts";
import { pricePlan } from "./prices.ts";

export function purchasingImpact(assumptions?: ModelState["assumptions"]) {
  const runs = comparePurchases(assumptions);
  const sum = (run: typeof runs.model) => ({
    shortage: run.reduce((s, d) => s + d.lostMargin, 0),
    expiry: run.reduce((s, d) => s + d.expiryBs, 0),
    missedPlates: run.reduce((s, d) => s + d.stockoutPlates, 0),
  });
  return {
    days: runs.model.length,
    model: sum(runs.model),
    traditional: sum(runs.traditional),
  };
}

function countImpact(state: ModelState, asOf: string) {
  const dayCounts = anomalyPlan(state, asOf).filter(
    (v) => v.kind === "count" && v.status !== "Rechazada",
  );
  const latest = dayCounts.sort(
    (a, b) => (b.countId ?? 0) - (a.countId ?? 0),
  )[0];
  if (latest) {
    const count = state.counts!.find((c) => c.id === latest.countId)!;
    return {
      synthetic: false,
      ingredient: count.ingredientId,
      difference: count.difference,
      theoretical: count.theoretical,
      physical: count.physical,
      unitCost: count.unitCost,
      amount: latest.amountBs,
      flagged: latest.flagged,
    };
  }
  // Replay the published synthetic physical count against its frozen official beef cost.
  const snapshot = officialCase();
  const ingredient = snapshot.ingredients.find(
    (i) => i.id === countCase.ingredientId,
  )!;
  const [theoretical, difference] = countCase.counts[0] as [
    number,
    number,
    boolean,
  ];
  const physical = theoretical + difference;
  const unitCost = ingredient.unitCost;
  snapshot.businessDay = countCase.initialDay;
  snapshot.wastes = countCase.historyGrams.map((quantity, index) => ({
    ingredientId: ingredient.id,
    quantity,
    date: addDays(snapshot.businessDay, index - countCase.historyGrams.length),
  }));
  snapshot.closedDays = snapshot.wastes.map((w) => w.date);
  snapshot.assumptions = state.assumptions;
  snapshot.counts = [
    {
      id: 1,
      businessDay: snapshot.businessDay,
      createdAt: snapshot.businessDay + "T12:25:00-04:00",
      ingredientId: ingredient.id,
      theoretical,
      physical,
      difference,
      unitCost,
      status: "Pendiente",
    },
  ];
  const detection = anomalyPlan(snapshot, snapshot.counts[0].createdAt).find(
    (a) => a.kind === "count",
  )!;
  return {
    synthetic: true,
    ingredient: ingredient.id,
    theoretical,
    physical,
    difference,
    unitCost,
    amount: detection.amountBs,
    flagged: detection.flagged,
  };
}

export function monthlyImpact(
  state: ModelState,
  asOf: string,
  buying = purchasingImpact(state.assumptions),
) {
  const get = parameters(state);
  const days = get("operatingDaysPerMonth");
  const prices = pricePlan(state, forecast(state, asOf)).map((p) => {
    const costRise = p.exactCost - p.baseCost;
    const erosion = costRise * p.baseUnits * days;
    const currentGross = (p.currentPrice - p.exactCost) * p.baseUnits;
    const recovered = (p.recommended.profit - currentGross) * days;
    return { ...p, costRise, erosion, recovered };
  });
  const erosion = prices.reduce((s, p) => s + p.erosion, 0);
  const recovered = prices.reduce((s, p) => s + p.recovered, 0);
  const scale = days / buying.days;
  const shortage =
    (buying.traditional.shortage - buying.model.shortage) * scale;
  const expiry = (buying.traditional.expiry - buying.model.expiry) * scale;
  const stockoutPlates =
    (buying.traditional.missedPlates - buying.model.missedPlates) * scale;
  const count = countImpact(state, asOf);
  const frequency = get("inventoryEventsPerMonth");
  const inventory = (count.flagged ? count.amount : 0) * frequency;
  return {
    days,
    prices,
    erosion,
    recovered,
    shortage,
    expiry,
    stockoutPlates,
    buying,
    count,
    frequency,
    inventory,
    time: get("orderTimeTargetSeconds"),
    total: recovered + expiry,
  };
}

// Simulate changes separately. Do not write the trials back to the assumptions table.
export function impactSensitivity(
  state: ModelState,
  asOf: string,
  key: string,
  buying: ReturnType<typeof purchasingImpact>,
) {
  const bounds = seed.find((s) => s.key === key)!;
  const get = parameters(state);
  const value = get(key);
  let { min, max } = bounds;
  if (key === "elasticity") {
    min = Math.max(min, get("elasticityLow"));
    max = Math.min(max, get("elasticityHigh"));
  }
  if (key.startsWith("profile.")) {
    const hour = Number(key.split(".")[1]);
    min = Math.max(min, get("profile." + Math.max(0, hour - 1)));
    max = Math.min(max, get("profile." + Math.min(23, hour + 1)));
  }
  return [0.75, 1.25].map((factor) => {
    const target = Math.max(min, Math.min(max, value * factor));
    const discrete = /^(life|lead)\./.test(key);
    const trial = discrete ? Math.round(target) : target;
    const assumptions = [
      ...(state.assumptions ?? []).filter((a) => a.key !== key),
      { key, value: trial },
    ];
    const varied = { ...state, assumptions };
    const purchasingChanges =
      /^(base\.|weight\.|weekend$|lead\.|life\.|takeawayShare$)/.test(key);
    const impact = monthlyImpact(
      varied,
      asOf,
      purchasingChanges ? purchasingImpact(assumptions) : buying,
    );
    return {
      trial,
      total: impact.total,
      inventory: impact.inventory,
      time: impact.time,
    };
  });
}

export function evaluateImpactReference(asOf: string) {
  const state = officialCase();
  const impact = monthlyImpact(state, asOf);
  const {
    days,
    erosion,
    recovered,
    shortage,
    expiry,
    stockoutPlates,
    count,
    frequency,
    inventory,
    time,
    total,
  } = impact;
  return {
    asOf,
    days,
    erosion,
    recovered,
    shortage,
    expiry,
    stockoutPlates,
    count,
    frequency,
    inventory,
    targetSeconds: time,
    measuredSeconds: null,
    total,
    sensitivity: Object.fromEntries(
      [
        "operatingDaysPerMonth",
        "maxIncrease",
        "elasticity",
        "inventoryEventsPerMonth",
        "orderTimeTargetSeconds",
        "base.PROD-01",
      ].map((key) => [key, impactSensitivity(state, asOf, key, impact.buying)]),
    ),
  };
}
