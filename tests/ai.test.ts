import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  anomalyPlan,
  buildPlan,
  forecast,
  pricePlan,
  recommend,
} from "../web/src/ai/plan.ts";
import { predictive } from "../web/src/ai/demand.ts";
import { evaluateLab, officialCase } from "../web/src/ai/lab.ts";
import {
  evaluateImpactReference,
  monthlyImpact,
  impactSensitivity,
  purchasingImpact,
} from "../web/src/ai/impact.ts";
import { median } from "../web/src/ai/anomalies.ts";
import { serviceStamp, serviceTime } from "../web/src/ai/model-state.ts";
const at = "2026-11-28T12:25:00-04:00";
const almost = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-8, a + " ≠ " + b);
test("prior informativo y jornada viva: usa exactamente la información disponible a las 12:25", () => {
  const state = officialCase(),
    base = forecast(state, at),
    p = base.products[0];
  assert.deepEqual(base.dates, ["2026-11-27"]);
  assert.equal(p.sold, 10);
  assert.equal(p.observed, 2);
  almost(base.fraction, 0.2 + ((0.43 - 0.2) * 25) / 60);
  almost(p.alpha, 14 * 2 + 2 + 10);
  almost(p.beta, 2 + 1 + 1.25 * base.fraction);
  almost(
    p.projectedClose,
    10 + (p.alpha / p.beta) * 1.25 * (1 - base.fraction),
  );
  assert.ok(
    p.remaining.p10 <= p.remaining.mean && p.remaining.mean <= p.remaining.p90,
  );
  assert.equal(p.baselineNext, 2);
  assert.equal(
    forecast(state, "2026-11-28T12:19:00-04:00").products[0].sold,
    6,
  );
  state.orders.push(
    {
      ...state.orders[0],
      createdAt: "2026-11-28T12:26:00-04:00",
      items: [{ productId: p.id, area: "Cocina", quantity: 999 }],
    },
    { ...state.orders[2], status: "Cancelado" },
    {
      ...state.orders[2],
      businessDay: "2026-11-29",
      createdAt: "2026-11-29T10:00:00-04:00",
    },
  );
  state.closedDays!.push("2026-11-29");
  assert.deepEqual(forecast(state, at), base);
});
test("jornadas cerradas sin ventas tienen exposición; sin historial queda el prior y la regla comienza en cero", () => {
  const s = officialCase();
  s.orders = [];
  s.closedDays = [];
  const atOpen = "2026-11-28T00:00:00-04:00";
  const first = forecast(s, atOpen).products[0];
  almost(first.remaining.mean, 14 * 1.25);
  assert.equal(first.baselineRemaining, 0);
  s.closedDays = ["2026-11-27"];
  const second = forecast(s, atOpen).products[0];
  almost(second.remaining.mean, (28 / 3) * 1.25);
  s.assumptions = [{ key: "base.PROD-01", value: 28 }];
  almost(
    forecast(s, atOpen).products[0].remaining.mean,
    2 * second.remaining.mean,
  );
  assert.deepEqual(
    forecast(s, "2026-11-28T23:59:59-04:00").products[0].remaining,
    { mean: 0, p10: 0, p90: 0 },
  );
});
test("cuantiles predictivos discretos coinciden con la geométrica y permanecen finitos en gran escala", () => {
  const geom = predictive(1, 1, 1);
  assert.equal(geom.quantile(0.5), 0);
  assert.equal(geom.quantile(0.9), 3);
  const large = predictive(30000, 60, 5);
  assert.ok(large.quantile(0.1) < 2500 && large.quantile(0.9) > 2500);
  assert.equal(predictive(1, 1, 0).quantile(0.9), 0);
});
test("newsvendor descuenta órdenes pendientes, aplica cuantil y cota perecedera y excluye futuros precios y referencias", () => {
  const s = officialCase(),
    proposal = recommend(s, 1, at),
    beef = proposal.items[0];
  assert.equal(beef.stock, 440);
  assert.equal(beef.traditional, 1060);
  assert.ok(beef.trend > 0);
  almost(
    beef.criticalRatio,
    (beef.shortageCost + beef.replacementPremium) /
      (beef.shortageCost + beef.replacementPremium + beef.excessCost),
  );
  assert.ok(beef.recommended > 600);
  s.prices!.push(
    {
      date: "2026-11-29",
      ingredientId: beef.id,
      unitCost: 100,
      referenceOnly: 0,
    },
    {
      date: "2026-11-28",
      ingredientId: beef.id,
      unitCost: 100,
      referenceOnly: 1,
    },
  );
  assert.deepEqual(recommend(s, 1, at), proposal);
  s.purchases = [
    {
      id: 1,
      status: "Pendiente",
      items: [{ ingredientId: beef.id, quantity: 600 }],
    },
    {
      id: 2,
      status: "Recibida",
      items: [{ ingredientId: beef.id, quantity: 1200 }],
    },
  ];
  const second = recommend(s, 1, at);
  assert.equal(second.items[0].recommended, beef.recommended - 600);
  assert.equal(second.items[0].traditional, 460);
  assert.deepEqual(second.purchaseSnapshot, [1]);
  for (const l of second.items) {
    assert.ok(l.recommended >= 0 && Number.isInteger(l.recommended));
    if (l.recommended > 0)
      assert.ok(l.stock + l.incoming + l.recommended <= l.shelfCap);
  }
  s.assumptions = [
    { key: "life.INS-01", value: 1 },
    { key: "lead.PROV-01", value: 4 },
  ];
  const short = recommend(s, 1, at).items[0];
  assert.ok(short.shelfCap < beef.shelfCap);
  assert.ok(short.demand > beef.demand);
  for (const h of [0, 8, 1.5, NaN]) assert.throws(() => recommend(s, h, at));
});
test("precios comparan todas las alternativas, conservan costo exacto del RPC y congelan aumentos repetidos", () => {
  const state = officialCase(),
    plan = pricePlan(state, forecast(state, at));
  assert.deepEqual(
    plan.map((p) => p.traditional.price),
    [31, 39, 25],
  );
  assert.equal(plan[2].exactCost, 10.425);
  for (const p of plan) {
    assert.equal(p.scenarios.length, 3);
    assert.equal(
      p.recommended.profit,
      Math.max(...p.scenarios.map((s) => s.profit)),
    );
    assert.ok(
      p.recommended.profit >= p.recommended.profitLow &&
        p.recommended.profit <= p.recommended.profitHigh,
    );
    almost(p.scenarios[0].units, p.baseUnits);
  }
  state.salePrices = [
    {
      id: 1,
      productId: plan[0].id,
      createdAt: at,
      exactCost: plan[0].exactCost,
    },
  ];
  state.products[0].price = plan[0].recommended.price;
  assert.equal(pricePlan(state, forecast(state, at))[0].scenarios.length, 1);
  state.products[0].exactCost += 0.2;
  assert.equal(pricePlan(state, forecast(state, at))[0].scenarios.length, 3);
  state.assumptions = [{ key: "maxIncrease", value: 0 }];
  assert.ok(
    pricePlan(state, forecast(state, at)).every(
      (p) => p.recommended.price === p.currentPrice,
    ),
  );
});
test("conteos y mermas comparan dispersión pasada y tolerancia; sus resultados no cambian el inventario", () => {
  const s = officialCase(),
    beef = s.ingredients[0];
  const count = {
    id: 4,
    ingredientId: beef.id,
    physical: 300,
    theoretical: 440,
    difference: -140,
    unitCost: 0.056,
    businessDay: s.businessDay,
    createdAt: at,
    status: "Pendiente",
  };
  s.counts = [
    count,
    { ...count, id: 5, createdAt: "2026-11-28T13:00:00-04:00" },
  ];
  const past = anomalyPlan(s, at);
  assert.equal(past.length, 1);
  assert.equal(past[0].flagged, true);
  assert.equal(past[0].traditional, true);
  almost(past[0].amountBs, 7.84);
  assert.equal(past[0].portions, 1);
  assert.equal(past[0].portionProductId, "PROD-01");
  s.wastes!.push({ ingredientId: beef.id, quantity: 800, date: "2026-11-29" });
  assert.deepEqual(anomalyPlan(s, at), past);
  s.wastes!.push(
    { id: "W-1", ingredientId: beef.id, quantity: 300, date: at },
    { id: "W-2", ingredientId: beef.id, quantity: 20, date: at },
  );
  const waste = anomalyPlan(s, at).find((a) => a.kind === "waste")!;
  assert.equal(waste.difference, -320);
  assert.equal(waste.median, 180);
  assert.equal(waste.mad, 0);
  assert.ok(waste.flagged);
  assert.equal(beef.stock, 440);
  assert.equal(median([4, 12, 3, 5]), 4.5);
  s.counts[0].createdAt = "2027-01-01T19:30:00-04:00";
  assert.ok(
    serviceStamp(s.counts[0].createdAt, s.businessDay).startsWith(
      "2026-11-28T19:30:",
    ),
  );
  assert.ok(serviceTime(s) >= "2026-11-28T19:30:00-04:00");
});
test("las métricas y el plan local se reproducen exactamente, sin ajustes a posteriori de casos", () => {
  const s = officialCase();
  assert.deepEqual(buildPlan(s, at), buildPlan(s, at));
  const evaluation = evaluateLab();
  const evidence = JSON.parse(
    readFileSync(
      new URL("../docs/evidence/evaluacion-ia.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(
    { ...evaluation, impact: evaluateImpactReference(at) },
    evidence,
  );
  assert.equal(evaluation.demandCases.length, 280);
  assert.equal(evaluation.anomalyCases.length, 20);
  assert.deepEqual(
    evaluation.buying.model.map((d) => d.requested),
    evaluation.buying.traditional.map((d) => d.requested),
  );
  for (const method of ["model", "traditional"] as const) {
    assert.equal(evaluation.buying[method].length, 28);
    for (const day of evaluation.buying[method]) {
      assert.equal(
        day.requested,
        day.sold + day.stockoutPlates + day.stockoutDrinks,
      );
      almost(day.totalCostBs, day.lostMargin + day.expiryBs);
    }
  }
  assert.equal(
    evaluation.rows.find((r) => r.metric === "coverage")!.traditional,
    null,
  );
  assert.ok(
    evaluation.rows.some(
      (r) => r.metric === "grossCentral" && r.difference! < 0,
    ),
  );
});

test("el tope explica el resultado solo si excluye un precio superior con mayor ganancia", () => {
  const s = officialCase();
  const plan = pricePlan(s, forecast(s, at));
  assert.deepEqual(
    plan.map((p) => p.recommended.price),
    [30, 37, 24],
  );
  assert.deepEqual(
    plan.map((p) => p.uncappedPrice),
    [48, 66, 40],
  );
  for (const p of plan) {
    assert.equal(p.capBinding, true);
    const gross = (v: number) =>
      (v - p.exactCost) * p.baseUnits * (v / p.currentPrice) ** p.elasticity;
    assert.ok(gross(p.uncappedPrice!) > gross(p.uncappedPrice! - 1));
    assert.ok(gross(p.uncappedPrice!) > gross(p.uncappedPrice! + 1));
  }
  for (const e of [-1, -0.5, 0]) {
    s.assumptions = [{ key: "elasticity", value: e }];
    assert.ok(
      pricePlan(s).every((p) => p.capBinding && p.uncappedPrice === null),
    );
  }
  s.assumptions = [{ key: "elasticity", value: -4 }];
  assert.ok(
    pricePlan(s).every(
      (p) => !p.capBinding && p.uncappedPrice === p.currentPrice,
    ),
  );
  s.salePrices = [
    {
      id: 1,
      productId: "PROD-01",
      exactCost: plan[0].exactCost,
      createdAt: at,
    },
  ];
  s.assumptions = [];
  assert.equal(pricePlan(s)[0].capBinding, false);
});
test("impacto reestima ambas políticas y separa el margen en riesgo, la recuperación y los conteos", () => {
  const state = officialCase();
  const m = monthlyImpact(state, at);
  almost(m.erosion, 781.2945904173106);
  almost(m.recovered, 336.9619770800165);
  almost(m.shortage, 7172.584285714283);
  almost(m.expiry, 231.4971428571428);
  almost(m.total, m.recovered + m.expiry);
  assert.equal(m.count.synthetic, true);
  almost(m.inventory, 15.68);
  state.counts = [
    {
      id: 1,
      ingredientId: "INS-01",
      theoretical: 440,
      physical: 290,
      difference: -150,
      unitCost: 0.05,
      businessDay: state.businessDay,
      createdAt: at,
      status: "Pendiente",
    },
  ];
  state.assumptions = [{ key: "inventoryEventsPerMonth", value: 3 }];
  const observed = monthlyImpact(state, at, m.buying);
  assert.equal(observed.count.synthetic, false);
  almost(observed.inventory, 22.5);
  almost(observed.total, m.total);
  state.assumptions.push({ key: "tolerance.g", value: 200 });
  assert.equal(monthlyImpact(state, at, m.buying).inventory, 0);
  const [less, more] = impactSensitivity(
    state,
    at,
    "operatingDaysPerMonth",
    m.buying,
  );
  almost(less.total, 0.75 * m.total);
  almost(more.total, 1.25 * m.total);
  const [weak, strong] = impactSensitivity(state, at, "elasticity", m.buying);
  assert.ok(weak.total > m.total && strong.total < m.total);
  const buy = purchasingImpact([{ key: "life.INS-01", value: 1 }]);
  assert.notEqual(buy.model.expiry, m.buying.model.expiry);
});
