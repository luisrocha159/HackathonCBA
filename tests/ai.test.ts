import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  forecast,
  recommend,
  type ModelState,
} from "../web/src/ai/purchases.ts";
import { evaluateLab, fitRidge, predictRidge } from "../web/src/ai/lab.ts";

// Official closing balances and orders 98–103 after applying the beef price increase.
const replay = (): ModelState =>
  JSON.parse(
    readFileSync(
      new URL("./fixtures/compra-oficial.json", import.meta.url),
      "utf8",
    ),
  );

test("el pronóstico excluye pedidos de hoy y posteriores", () => {
  const state = replay();
  const expected = forecast(state);
  assert.deepEqual(expected.dates, ["2026-11-27"]);
  assert.equal(expected.days, 1);
  assert.equal(expected.confidence, "Baja");
  assert.deepEqual(
    expected.products.map((p) => p.mean),
    [1.5, 1.5, 2, 1.5, 0.5],
  );
  state.orders.push({
    businessDay: "2026-11-29",
    status: "Entregado",
    mode: "mesa",
    items: [{ productId: "PROD-01", area: "Cocina", quantity: 99 }],
  });
  assert.deepEqual(forecast(state), expected);
  state.orders = state.orders.filter((o) => o.businessDay < state.businessDay);
  assert.deepEqual(forecast(state), expected);
});

test("el modelo local y la regla al mínimo conservan el caso oficial", () => {
  const state = replay();
  const proposal = recommend(state, 1);
  assert.equal(proposal.businessDay, "2026-11-28");
  assert.deepEqual(
    proposal.items
      .filter((i) => i.recommended > 0)
      .map((i) => [i.id, i.traditional, i.recommended, i.urgency]),
    [
      ["INS-01", 1060, 2970, "Hoy"],
      ["INS-03", 0, 620, "Próxima jornada"],
      ["INS-11", 1500, 3500, "Hoy"],
    ],
  );
  assert.equal(proposal.total, 195.24);
  assert.deepEqual(
    proposal.snapshot,
    state.ingredients.map((i) => [i.id, i.stock, i.unitCost]),
  );
  assert.match(proposal.warning, /insuficiente/);
  assert.ok(
    proposal.items.every(
      (i) => Number.isInteger(i.recommended) && i.recommended >= 0,
    ),
  );
});

test("ambas reglas descuentan únicamente las compras pendientes", () => {
  const state = replay();
  state.purchases = [
    {
      id: 2,
      status: "Pendiente",
      items: [{ ingredientId: "INS-01", quantity: 600 }],
    },
    {
      id: 1,
      status: "Recibida",
      items: [{ ingredientId: "INS-01", quantity: 500 }],
    },
  ];
  const proposal = recommend(state);
  const beef = proposal.items.find((i) => i.id === "INS-01")!;
  assert.equal(beef.incoming, 600);
  assert.equal(beef.traditional, 460);
  assert.equal(beef.recommended, 2370);
  assert.deepEqual(proposal.purchaseSnapshot, [2]);
  for (const bad of [0, 8, 1.1, NaN])
    assert.throws(() => recommend(state, bad));
});

test("las métricas del pronóstico conservan el bloque oficial de hora pico", () => {
  const state = replay(),
    prediction = forecast(state);
  for (const [field, expected] of [
    ["mean", 4.4],
    ["baseline", 4.2],
  ] as const) {
    const absolute = prediction.products.map((p) => {
      const real = state.orders
        .filter((o) => o.businessDay === state.businessDay)
        .flatMap((o) => o.items)
        .filter((i) => i.productId === p.id)
        .reduce((n, i) => n + i.quantity, 0);
      return Math.abs(real - p[field]);
    });
    assert.equal(absolute.reduce((a, b) => a + b) / absolute.length, expected);
  }
});

test("ridge ajusta una señal lineal y el laboratorio conserva el protocolo sintético", () => {
  const xs = Array.from({ length: 30 }, (_, i) => [1, i / 30]);
  const ys = xs.map((x) => 3 + 5 * x[1]);
  const weights = fitRidge(xs, ys, 0.00001);
  assert.ok(Math.abs(predictRidge(weights, [1, 0.5]) - 5.5) < 0.001);
  const lab = evaluateLab();
  assert.equal(lab.source, "sintético");
  assert.deepEqual(
    [
      lab.trainDays,
      lab.testDays,
      lab.seed,
      lab.coefficients.length,
      lab.points.length,
    ],
    [56, 28, 20261128, 5, 140],
  );
  assert.equal(lab.points[0].dayIndex, 56);
  assert.ok(Math.abs(lab.modelMae - 1.3318798184237441) < 1e-10);
  assert.ok(Math.abs(lab.baselineMae - 2.3826530612244885) < 1e-10);
  assert.deepEqual(evaluateLab(), lab);
});
