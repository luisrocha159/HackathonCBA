import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../server/store.js";
import { menuRows, stockRows, recipeRows, priceRows, saleRows, wasteRows, tables } from "../server/reference.js";
import { forecast, recommend } from "../server/intelligence.js";
import { date } from "../public/ui.js";

function storeFor(t) {
  const store = createStore();
  t.after(() => store.close());
  return store;
}
const amount = (cell) => Number(cell.split(" ")[0].replaceAll(",", ""));

test("las siete tablas oficiales están completas y el menú y sus 30 componentes cuadran en SQLite", (t) => {
  const state = storeFor(t).state();
  assert.deepEqual(tables.map(t => t.rows.length), [5, 30, 13, 10, 13, 12, 6]);
  assert.equal(state.products.length, menuRows.length);
  assert.equal(state.products.flatMap(p => p.recipe).length, recipeRows.length);
  for (const [id, , category, area, sale, base, margin] of menuRows) {
    const p = state.products.find(p => p.id === id);
    assert.deepEqual([p.area, p.price, p.cost, p.margin.toFixed(1) + "%"],
      [area, Number(sale), Number(base), margin], id);
    assert.equal(p.area === "Cocina" ? "Platos" : "Bebidas", category);
  }
  for (const [product, id, , qty, unit, cost, subtotal] of recipeRows) {
    const component = state.products.find(p => p.id === product).recipe.find(r => r.ingredientId === id);
    assert.deepEqual([component.quantity, component.unit, component.unitCost, component.subtotal],
      [Number(qty), unit, Number(cost), Number(subtotal)], product + "/" + id);
  }
});

test("los 13 saldos, sus 8 proveedores y los 10 precios coinciden con el catálogo", (t) => {
  const state = storeFor(t).state();
  assert.equal(state.suppliers.length, 8);
  assert.equal(state.ingredients.length, stockRows.length);
  for (const [id, , unit, supplier, cost, stock, min] of stockRows) {
    const i = state.ingredients.find(i => i.id === id);
    assert.deepEqual([i.unit, i.supplier + " (" + i.supplierId + ")", i.unitCost, i.stock, i.initialStock, i.minStock],
      [unit, supplier, amount(cost), amount(stock), amount(stock), amount(min)], id);
  }
  assert.equal(state.prices.length, priceRows.length);
  for (const [id, ins, supplier, day, cost, unit, note] of priceRows) {
    const p = state.prices.find(p => p.id === id);
    assert.deepEqual([p.ingredientId, p.supplierId, p.date, p.unitCost, p.note],
      [ins, supplier, day, Number(cost), note], id);
    assert.equal(state.ingredients.find(i => i.id === ins).unit, unit);
  }
});

test("las seis mermas conservan motivo y fecha y no descuentan nuevamente el stock inicial", (t) => {
  const state = storeFor(t).state();
  assert.equal(state.wastes.length, wasteRows.length);
  assert.deepEqual(state.movements, []);
  for (const [id, day, ins, , qty, unit, reason] of wasteRows) {
    const w = state.wastes.find(w => w.id === id);
    assert.deepEqual([w.date, w.ingredientId, w.quantity, w.unit, w.reason, w.historical],
      [day, ins, Number(qty), unit, reason, 1], id);
  }
});

test("las 12 líneas de venta reproducen horas, estados, subtotales y existencias del paquete", (t) => {
  const store = storeFor(t);
  store.changePrice("INS-01", 0.056, "PROV-01");
  store.demoOrders({ referenceStates: true });
  const state = store.state();
  assert.equal(state.orders.length, 6);
  assert.equal(state.orders.flatMap(o => o.items).length, saleRows.length);
  for (const [id, localTime, mode, product, qty, price, subtotal, status] of saleRows) {
    const order = state.orders.find(o => o.id === Number(id.slice(4)));
    const line = order.items.find(i => i.productId === product);
    assert.deepEqual([order.createdAt, order.mode === "mesa" ? "Mesa " + order.table : "Para llevar",
      order.status, line.quantity, line.price, line.price * line.quantity],
      [localTime.replace(" ", "T") + ":00-04:00", mode, status, Number(qty), Number(price), Number(subtotal)], id);
    for (const ticket of state.tickets.filter(t => t.orderId === order.id)) assert.equal(ticket.status, status);
  }
  for (const [id, , , , , initial] of stockRows) {
    let consumed = 0;
    for (const [, , mode, product, qty] of saleRows.filter(row => row[1].startsWith(state.businessDay))) {
      const recipe = recipeRows.find(r => r[0] === product && r[1] === id);
      if (recipe) consumed += Number(qty) * Number(recipe[3]);
      if (id === "INS-13" && mode === "Para llevar" && menuRows.find(m => m[0] === product)[3] === "Cocina")
        consumed += Number(qty);
    }
    assert.equal(state.ingredients.find(i => i.id === id).stock, amount(initial) - consumed, id);
  }
  assert.deepEqual(state.products.slice(0, 3).map(p => [p.cost, p.margin.toFixed(1)]),
    [[12.52, "55.3"], [17, "51.4"], [10.43, "52.6"]]);
});

test("evaluación de la recomendación y del pronóstico sobre el bloque oficial de hora pico", (t) => {
  const store = storeFor(t);
  const before = forecast(store.state());
  assert.deepEqual(before.dates, ["2026-11-27"]);
  store.changePrice("INS-01", 0.056, "PROV-01");
  store.demoOrders();
  const state = store.state();
  const proposal = recommend(state, 1);
  const selected = proposal.items.filter(i => ["INS-01", "INS-11"].includes(i.id));
  assert.deepEqual(selected.map(i => [i.traditional, i.recommended, i.urgency]),
    [[1060, 2970, "Hoy"], [1500, 3500, "Hoy"]]);
  const mae = (key) => before.products.reduce((error, p) => {
    const observed = saleRows.filter(row => row[1].startsWith(state.businessDay) && row[3] === p.id)
      .reduce((sum, row) => sum + Number(row[4]), 0);
    return error + Math.abs(p[key] - observed);
  }, 0) / before.products.length;
  assert.equal(mae("mean"), 4.4);
  assert.equal(mae("baseline"), 4.2);
});

test("una fecha civil se mantiene en Bolivia mientras un instante UTC se convierte a hora local", () => {
  assert.equal(date("2026-11-27"), date("2026-11-27T12:00:00-04:00"));
  assert.equal(date("2026-11-27T02:00:00Z"), date("2026-11-26"));
});
