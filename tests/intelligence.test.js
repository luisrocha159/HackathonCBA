import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../server/store.js";
import {
  forecast,
  recommend,
  evaluateLab,
  fitRidge,
  predictRidge,
} from "../server/intelligence.js";

test("pronóstico oficial aprende sólo de jornadas anteriores, sin filtrar datos futuros", (t) => {
  const s = createStore();
  t.after(() => s.close());
  const before = forecast(s.state());
  assert.equal(before.days, 1);
  assert.equal(before.confidence, "Baja");
  assert.equal(before.products.find((x) => x.id === "PROD-01").observed, 2);
  s.demoOrders();
  assert.deepEqual(forecast(s.state()), before);
});
test("recomendación consume recetas oficiales y compara misma existencia con regla tradicional", (t) => {
  const s = createStore();
  t.after(() => s.close());
  s.demoOrders();
  const r = recommend(s.state(), 1);
  const meat = r.items.find((i) => i.id === "INS-01"),
    orange = r.items.find((i) => i.id === "INS-11");
  assert.equal(meat.traditional, 1060);
  assert.equal(orange.traditional, 1500);
  assert.ok(orange.recommended > orange.traditional);
  assert.ok(r.warning.includes("insuficiente"));
  for (const i of r.items)
    assert.ok(Number.isInteger(i.recommended) && i.recommended >= 0);
  assert.throws(() => recommend(s.state(), 0));
});
test("supervisión humana: aprobar genera compra, sin alterar stock hasta recibir", (t) => {
  const s = createStore();
  t.after(() => s.close());
  s.demoOrders();
  const r = s.saveRecommendation(recommend(s.state(), 1));
  const before = s.state().ingredients[0].stock;
  const reviewed = s.reviewRecommendation(
    r.id,
    "Aprobada",
    "Revisado por administrador",
  );
  assert.equal(s.state().ingredients[0].stock, before);
  assert.ok(reviewed.purchase.id);
  s.receivePurchase(reviewed.purchase.id);
  assert.ok(s.state().ingredients[0].stock > before);
  assert.throws(
    () => s.reviewRecommendation(r.id, "Aprobada", "Otra aprobación"),
    /revisada/,
  );
});
test("modelo ridge aprende coeficientes a partir de ejemplos", () => {
  const xs = Array.from({ length: 30 }, (_, i) => [1, i / 30]);
  const ys = xs.map((x) => 3 + 5 * x[1]);
  const model = fitRidge(xs, ys, 0.00001);
  assert.ok(Math.abs(predictRidge(model, [1, 0.5]) - 5.5) < 0.001);
});
test("propuesta desactualizada exige regeneración tras movimiento de inventario", (t) => {
  const s = createStore();
  t.after(() => s.close());
  s.demoOrders();
  const r = s.saveRecommendation(recommend(s.state(), 1));
  s.waste("INS-01", 1, "Prueba de variación");
  assert.throws(
    () => s.reviewRecommendation(r.id, "Aprobada", "Aprobación tardía"),
    /desactualizada/,
  );
  assert.equal(s.state().purchases.length, 0);
  s.reviewRecommendation(r.id, "Rechazada", "Los datos cambiaron");
});
test("laboratorio identifica datos sintéticos, evalúa corte temporal e incluye ambas métricas", () => {
  const r = evaluateLab();
  assert.equal(r.source, "sintético");
  assert.equal(r.trainDays, 56);
  assert.equal(r.testDays, 28);
  assert.ok(r.modelMae >= 0);
  assert.ok(r.baselineMae >= 0);
  assert.equal(r.points.length, 140);
  assert.ok(r.modelMae < r.baselineMae);
  assert.equal(r.points[0].dayIndex, 56);
  assert.ok(r.coefficients.length === 5);
});

test("las propuestas conservan la jornada operativa aunque el reloj en Bolivia marque el día anterior", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-11-28T03:55:00Z") });
  const s = createStore();
  t.after(() => s.close());
  s.saveRecommendation(recommend(s.state(), 1));
  const proposal = s.state().recommendations[0];
  assert.equal(proposal.businessDay, "2026-11-28");
  assert.equal(proposal.data.businessDay, proposal.businessDay);
  assert.equal(proposal.createdAt, "2026-11-27T23:55:00.000-04:00");
  s.closeDay();
  assert.equal(s.state().recommendations[0].businessDay, proposal.businessDay);
});
