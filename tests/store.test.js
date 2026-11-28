import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../server/store.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { existsSync, unlinkSync } from "node:fs";

const open = (t) => {
  const s = createStore();
  t.after(() => s.close());
  return s;
};
const classic = (quantity = 1) => ({
  mode: "mesa",
  table: 3,
  items: [{ productId: "PROD-01", quantity }],
});

test("escenario oficial: 3 pedidos, gramajes, envases, alertas y márgenes exactos", (t) => {
  const s = open(t);
  assert.equal(s.state().ingredients.length, 13);
  assert.equal(s.state().products.length, 5);
  s.changePrice("INS-01", 0.056, "PROV-01");
  s.demoOrders();
  const state = s.state(),
    stock = (id) => state.ingredients.find((x) => x.id === id).stock;
  assert.equal(stock("INS-01"), 440);
  assert.equal(stock("INS-11"), 500);
  assert.equal(stock("INS-12"), 44);
  assert.equal(stock("INS-13"), 92);
  assert.equal(state.summary.sales, 504);
  assert.deepEqual(state.alerts.map((x) => x.id).sort(), ["INS-01", "INS-11"]);
  assert.deepEqual(
    state.products.slice(0, 3).map((x) => x.cost),
    [12.52, 17, 10.43],
  );
  assert.equal(state.orders.filter((x) => !x.historical).length, 3);
  assert.equal(state.tickets.filter((x) => x.status === "Pendiente").length, 6);
  assert.equal(
    state.tickets.find((x) => x.orderId === 102 && x.area === "Barra").items
      .length,
    1,
  );
});
test("rechazo atómico cuando falta un insumo: no crea pedido ni modifica stock", (t) => {
  const s = open(t),
    before = s.state();
  assert.throws(
    () => s.createOrder(classic(100), "too-large"),
    /Stock insuficiente/,
  );
  assert.deepEqual(s.state().ingredients, before.ingredients);
  assert.equal(s.state().orders.length, 3);
});
test("idempotencia persiste y rechaza reutilizar clave con contenido distinto", (t) => {
  const s = open(t),
    a = s.createOrder(classic(), "same-key"),
    b = s.createOrder(classic(), "same-key");
  assert.equal(a.id, b.id);
  assert.equal(s.state().ingredients[0].stock, 2360);
  assert.throws(() => s.createOrder(classic(2), "same-key"), /reutilizada/);
});
test("cantidades inválidas, productos inexistentes y mesa ausente se rechazan", (t) => {
  const s = open(t);
  for (const q of [0, -1, 1.5, NaN, Infinity, "2"])
    assert.throws(() => s.createOrder(classic(q), "key-" + q));
  assert.throws(() =>
    s.createOrder({ ...classic(), table: null }, "null-table"),
  );
  assert.throws(() =>
    s.createOrder(
      { mode: "llevar", items: [{ productId: "PROD-X", quantity: 1 }] },
      "missing",
    ),
  );
});
test("estados por área, cobro y entrega sin descontar otra vez", (t) => {
  const s = open(t),
    o = s.createOrder(classic(), "flow");
  const ticket = s.state().tickets.find((x) => x.orderId === o.id);
  assert.throws(() => s.advanceTicket(ticket.id, "Listo"), /Transición/);
  assert.throws(() => s.deliver(o.id), /listas/);
  s.advanceTicket(ticket.id, "En preparación");
  s.advanceTicket(ticket.id, "Listo");
  s.pay(o.id, "efectivo");
  s.deliver(o.id);
  assert.equal(s.state().orders.find((x) => x.id === o.id).status, "Entregado");
  assert.equal(s.state().ingredients[0].stock, 2360);
  assert.throws(() => s.pay(o.id, "efectivo"), /cobrado/);
});
test("cancelación devuelve consumo original una vez y conserva costo histórico", (t) => {
  const s = open(t),
    o = s.createOrder(classic(), "cancel");
  s.changePrice("INS-01", 0.056, "PROV-01");
  assert.equal(s.state().orders.find((x) => x.id === o.id).cost, 11.4);
  s.cancel(o.id, "Cliente se retiró");
  assert.equal(s.state().ingredients[0].stock, 2500);
  assert.throws(() => s.cancel(o.id, "Repetido"), /cancelado/);
});
test("no cancela cuando cocina ya empezó; merma y recepción quedan auditadas", (t) => {
  const s = open(t),
    o = s.createOrder(classic(), "cooking");
  s.advanceTicket(s.state().tickets[0].id, "En preparación");
  assert.throws(() => s.cancel(o.id, "Ya preparan"), /preparación/);
  s.waste("INS-01", 100, "Recorte adicional");
  assert.equal(s.state().ingredients[0].stock, 2260);
  assert.throws(() => s.waste("INS-01", 9999, "Exceso"), /Stock/);
  const p = s.createPurchase(
    [{ ingredientId: "INS-01", quantity: 500 }],
    "Compra manual",
  );
  s.receivePurchase(p.id);
  assert.equal(s.state().ingredients[0].stock, 2760);
  assert.throws(() => s.receivePurchase(p.id), /recibida/);
  assert.ok(s.state().movements.length >= 3);
});
test("paquete demo no se aplica dos veces y reset restaura datos base", (t) => {
  const s = open(t);
  s.demoOrders();
  assert.throws(() => s.demoOrders(), /ejecutado/);
  s.reset();
  assert.equal(s.state().ingredients[0].stock, 2500);
  assert.equal(s.state().orders.length, 3);
});
test("precio sólo proveedor autorizado y valor positivo finito; no altera ventas previas", (t) => {
  const s = open(t);
  assert.throws(() => s.changePrice("INS-01", 0.05, "PROV-99"), /proveedor/);
  for (const v of [0, -1, Infinity, NaN, "0.056"])
    assert.throws(() => s.changePrice("INS-01", v, "PROV-01"));
  assert.equal(s.state().ingredients[0].unitCost, 0.048);
});
test("cerrar jornada exige terminar pedidos y permite aprender de la nueva jornada", (t) => {
  const s = open(t);
  const o = s.createOrder(classic(), "close-day");
  assert.throws(() => s.closeDay(), /activos/);
  const ticket = s.state().tickets.find((t) => t.orderId === o.id);
  s.advanceTicket(ticket.id, "En preparación");
  s.advanceTicket(ticket.id, "Listo");
  s.pay(o.id, "qr");
  s.deliver(o.id);
  s.closeDay();
  assert.equal(s.state().businessDay, "2026-11-29");
  assert.equal(s.state().summary.sales, 0);
  assert.equal(
    s.state().orders.find((x) => x.id === o.id).businessDay,
    "2026-11-28",
  );
});
test("persistencia: reiniciar base conserva pedidos, precios e idempotencia", (t) => {
  const filename = join(
    tmpdir(),
    `el-valle-test-${crypto.randomUUID()}.sqlite`,
  );
  t.after(() => {
    for (const suffix of ["", "-wal", "-shm"])
      if (existsSync(filename + suffix)) unlinkSync(filename + suffix);
  });
  const first = createStore(filename);
  const o = first.createOrder(classic(), "persistent-key");
  first.changePrice("INS-01", 0.056, "PROV-01");
  first.close();
  const second = createStore(filename);
  try {
    assert.equal(second.state().ingredients[0].stock, 2360);
    assert.equal(second.state().ingredients[0].unitCost, 0.056);
    assert.equal(second.order(o.id).cost, 11.4);
    assert.equal(second.createOrder(classic(), "persistent-key").id, o.id);
    assert.equal(second.state().ingredients[0].stock, 2360);
  } finally {
    second.close();
  }
});

test("las comandas guardan la hora real de recepción, independiente de las horas del paquete", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-11-28T03:59:59.400Z") });
  const store = open(t);
  store.demoOrders();
  const { orders, tickets } = store.state();
  assert.equal(orders.find((o) => o.id === 101).createdAt, "2026-11-28T12:15:00-04:00");
  assert.equal(tickets.length, 6);
  assert.ok(tickets.every((t) => t.receivedAt === "2026-11-27T23:59:59.400-04:00"));
  t.mock.timers.tick(1000);
  store.advanceTicket(tickets[0].id, "En preparación");
  const advanced = store.state().tickets.find((t) => t.id === tickets[0].id);
  assert.equal(advanced.receivedAt, tickets[0].receivedAt);
  assert.equal(advanced.updatedAt, "2026-11-28T00:00:00.400-04:00");
});

test("el historial muestra el alza aplicada una vez y conserva los cambios posteriores", (t) => {
  const store = open(t);
  const increases = () => store.state().prices.filter((p) => p.ingredientId === "INS-01" && p.unitCost === 0.056);
  assert.deepEqual(increases().map((p) => [p.id, p.referenceOnly]), [["PH-04", 1]]);
  store.changePrice("INS-01", 0.056, "PROV-01");
  const version = store.version;
  store.changePrice("INS-01", 0.056, "PROV-01");
  assert.equal(store.version, version);
  assert.deepEqual(increases().map((p) => p.referenceOnly), [0]);
  store.changePrice("INS-01", 0.05, "PROV-01");
  store.changePrice("INS-01", 0.056, "PROV-01");
  assert.equal(increases().length, 2);
});

test("migrar una base existente recupera la llegada desde los descuentos y conserva los pedidos", (t) => {
  const filename = join(tmpdir(), `el-valle-migracion-${crypto.randomUUID()}.sqlite`);
  t.after(() => {
    for (const suffix of ["", "-wal", "-shm"])
      if (existsSync(filename + suffix)) unlinkSync(filename + suffix);
  });
  const old = createStore(filename);
  old.demoOrders();
  const original = old.state();
  old.db.exec("ALTER TABLE tickets DROP COLUMN received_at");
  old.close();
  const migrated = createStore(filename);
  try {
    const state = migrated.state();
    assert.deepEqual(state.orders, original.orders);
    assert.deepEqual(state.ingredients, original.ingredients);
    for (const t of state.tickets) {
      const first = original.movements.filter((m) => m.reference === "PED-" + t.orderId).at(-1);
      assert.equal(t.receivedAt, first.createdAt);
    }
    assert.ok(state.version > original.version);
  } finally {
    migrated.close();
  }
});
