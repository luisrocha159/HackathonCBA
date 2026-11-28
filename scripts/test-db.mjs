// Pruebas de integración con sesiones reales. El finally restaura la jornada oficial.
import assert from "node:assert/strict";
import { planDecisions, planPermissions } from "./test-db-plan.mjs";
import { publicClient, station, rpc, reset, state } from "./test-client.mjs";
import { advanceOfficialTickets, takeOfficialOrders, updateBeefPrice } from "./test-live-scenario.mjs";
import { recommend } from "../web/src/ai/purchases.ts";

import {
  menuRows,
  stockRows,
  recipeRows,
  priceRows,
  saleRows,
  wasteRows,
} from "./official-data.mjs";

function compareSeed(initial) {
  const amount = (cell) => Number(cell.split(" ")[0].replaceAll(",", ""));
  for (const [id, , , area, price, cost, margin] of menuRows) {
    const p = initial.products.find((p) => p.id === id);
    assert.deepEqual(
      [p.area, p.price, p.cost, p.margin.toFixed(1) + "%"],
      [area, Number(price), Number(cost), margin],
      id,
    );
  }
  for (const [product, ingredient, , qty, unit, price, total] of recipeRows) {
    const r = initial.products
      .find((p) => p.id === product)
      .recipe.find((r) => r.ingredientId === ingredient);
    assert.deepEqual(
      [r.quantity, r.unit, r.unitCost, r.subtotal],
      [Number(qty), unit, Number(price), Number(total)],
      product + "/" + ingredient,
    );
  }
  for (const [id, , unit, supplier, cost, balance, min] of stockRows) {
    const i = initial.ingredients.find((i) => i.id === id);
    assert.deepEqual(
      [
        i.unit,
        i.supplier + " (" + i.supplierId + ")",
        i.unitCost,
        i.stock,
        i.initialStock,
        i.minStock,
      ],
      [
        unit,
        supplier,
        amount(cost),
        amount(balance),
        amount(balance),
        amount(min),
      ],
      id,
    );
  }
  for (const [id, ingredient, supplier, day, cost, , note] of priceRows) {
    const p = initial.prices.find((p) => p.id === id);
    assert.deepEqual(
      [p.ingredientId, p.supplierId, p.date, p.unitCost, p.note],
      [ingredient, supplier, day, Number(cost), note],
      id,
    );
  }
  for (const [id, day, ingredient, , qty, unit, reason] of wasteRows) {
    const w = initial.wastes.find((w) => w.id === id);
    assert.deepEqual(
      [w.date, w.ingredientId, w.quantity, w.unit, w.reason, !!w.historical],
      [day, ingredient, Number(qty), unit, reason, true],
      id,
    );
  }
  assert.deepEqual(initial.movements, []);
}

const [admin, cash, cook, bar] = await Promise.all(
  ["admin", "caja", "cocina", "barra"].map(station),
);
const anonymous = publicClient();
const classic = (key, quantity = 1) => ({
  key,
  mode: "mesa",
  table: 3,
  items: [{ productId: "PROD-01", quantity }],
});
const stock = (s, id = "INS-01") =>
  s.ingredients.find((x) => x.id === id).stock;
async function official() {
  const initial = await state(admin);
  assert.equal(initial.businessDay, "2026-11-28");
  assert.deepEqual(
    [
      initial.products.length,
      initial.ingredients.length,
      initial.suppliers.length,
      initial.prices.length,
      initial.orders.length,
      initial.wastes.length,
    ],
    [5, 13, 8, 10, 3, 6],
  );
  compareSeed(initial);
  const meals = initial.products.slice(0, 3);
  assert.equal(meals[2].exactBaseCost, 9.545);
  assert.equal(initial.products.flatMap((p) => p.recipe).length, 30);
  await updateBeefPrice(admin);
  await takeOfficialOrders(cash);
  await advanceOfficialTickets(admin);
  const s = await state(admin);
  for (const [
    id,
    localTime,
    mode,
    product,
    qty,
    price,
    subtotal,
    status,
  ] of saleRows) {
    const order = s.orders.find((o) => o.id === Number(id.slice(4)));
    const item = order.items.find((i) => i.productId === product);
    if (order.historical) {
      assert.equal(
        Date.parse(order.createdAt),
        Date.parse(localTime.replace(" ", "T") + ":00-04:00"),
      );
    } else {
      assert.ok(Number.isFinite(Date.parse(order.createdAt)));
      assert.equal(order.businessDay, s.businessDay);
      assert.equal(order.officialDemo, false);
    }
    assert.deepEqual(
      [
        order.mode === "mesa" ? "Mesa " + order.table : "Para llevar",
        order.status,
        item.quantity,
        item.price,
        item.quantity * item.price,
      ],
      [
        mode,
        status,
        Number(qty),
        Number(price),
        Number(subtotal),
      ],
      id,
    );
  }
  assert.equal(s.summary.sales, 504);
  assert.deepEqual(
    ["INS-01", "INS-11", "INS-12", "INS-13"].map((id) => stock(s, id)),
    [440, 500, 44, 92],
  );
  assert.deepEqual(
    s.products.slice(0, 3).map((p) => p.cost),
    [12.52, 17, 10.43],
  );
  assert.equal(s.products[2].exactCost, 10.425);
  assert.deepEqual(
    s.products.slice(0, 3).map((p) => p.margin.toFixed(1)),
    ["55.3", "51.4", "52.6"],
  );
  assert.deepEqual(
    s.products.slice(0, 3).map((p) => p.marginDelta.toFixed(1)),
    ["-4.0", "-4.6", "-4.0"],
  );
  assert.deepEqual(s.alerts.map((i) => i.id).sort(), ["INS-01", "INS-11"]);
  assert.equal(s.tickets.length, 6);
  assert.ok(s.tickets.every((t) => Date.parse(t.receivedAt) > 0));
  assert.equal(
    s.prices.filter((p) => p.ingredientId === "INS-01" && p.unitCost === 0.056)
      .length,
    1,
  );
  assert.deepEqual(
    s.orders
      .filter((o) => !o.historical)
      .map((o) => o.id)
      .sort(),
    [101, 102, 103],
  );
}
async function permissions() {
  for (const [client, area] of [
    [cook, "Cocina"],
    [bar, "Barra"],
    [cash, null],
  ]) {
    const s = await state(client);
    for (const privateKey of [
      "ingredients",
      "prices",
      "alerts",
      "recommendations",
      "purchases",
      "audit",
    ])
      assert.equal(s[privateKey].length, 0);
    assert.ok(
      !Object.hasOwn(s.summary, "cost") && !Object.hasOwn(s.summary, "margin"),
    );
    for (const product of s.products)
      assert.ok(!("cost" in product) && !("recipe" in product));
    for (const ticket of s.tickets) {
      if (area) assert.equal(ticket.area, area);
      for (const line of ticket.items)
        assert.ok(!("cost" in line) && !("costUnits" in line));
    }
    for (const order of s.orders) {
      assert.ok(!("cost" in order) && !("consumption" in order));
      if (area) assert.ok(order.items.every((i) => i.area === area));
    }
    await assert.rejects(
      rpc(client, "cambiar_precio", {
        ingredientId: "INS-01",
        supplierId: "PROV-01",
        unitCost: 0.5,
      }),
    );
    assert.ok((await client.from("insumos").select("id").limit(1)).error);
  }
  await assert.rejects(state(anonymous));
  await assert.rejects(
    rpc(anonymous, "crear_pedido", classic("anonymous-check")),
  );
  for (const table of [
    "personal",
    "sincronizacion",
    "productos",
    "insumos",
    "pedidos",
  ])
    assert.ok((await anonymous.from(table).select("*").limit(1)).error);
  const other = (await state(bar)).tickets[0];
  await assert.rejects(
    rpc(cook, "avanzar_comanda", { id: other.id, status: "En preparación" }),
  );
}
async function race() {
  const outcomes = await Promise.allSettled(
    ["race-left", "race-right"].map((k) =>
      rpc(cash, "crear_pedido", classic(k, 10)),
    ),
  );
  assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(
    outcomes.find((r) => r.status === "rejected").reason.message,
    /stock/i,
  );
  const s = await state(admin);
  assert.equal(stock(s), 1100);
  assert.equal(s.summary.orders, 1);
  assert.ok(s.ingredients.every((i) => i.stock >= 0));
}
async function retryAndCancel() {
  const payload = classic("same-payload-key");
  const [a, b] = await Promise.all([
    rpc(cash, "crear_pedido", payload),
    rpc(cash, "crear_pedido", payload),
  ]);
  assert.equal(a.id, b.id);
  assert.equal(a.shiftNumber, 1);
  assert.equal(a.shiftNumber, b.shiftNumber);
  assert.equal(stock(await state(admin)), 2360);
  await assert.rejects(rpc(cash, "crear_pedido", classic(payload.key, 2)));
  await updateBeefPrice(admin);
  assert.equal(
    (await state(admin)).orders.find((o) => o.id === a.id).cost,
    11.4,
  );
  await assert.rejects(
    rpc(cash, "cancelar", { id: a.id, reason: "Cambio de mesa" }),
    /Tu perfil no tiene permiso/,
  );
  assert.equal(stock(await state(admin)), 2360);
  await rpc(admin, "cancelar", { id: a.id, reason: "Cambio de mesa" });
  await assert.rejects(
    rpc(admin, "cancelar", { id: a.id, reason: "Segundo intento" }),
  );
  assert.equal(stock(await state(admin)), 2500);
}
async function deliverThenCollect() {
  const order = await rpc(cash, "crear_pedido", {
    key: "entregar-antes-del-cobro",
    mode: "mesa",
    table: 3,
    items: [
      { productId: "PROD-01", quantity: 1 },
      { productId: "PROD-04", quantity: 1 },
    ],
  });
  for (const station of [cook, bar]) {
    const ticket = (await state(station)).tickets.find((t) => t.orderId === order.id);
    assert.ok(ticket);
    await rpc(station, "avanzar_comanda", { id: ticket.id, status: "En preparación" });
    await rpc(station, "avanzar_comanda", { id: ticket.id, status: "Listo" });
    if (station === cook) {
      await assert.rejects(rpc(cash, "entregar", { id: order.id }), /Todas las áreas/);
    }
  }
  const delivered = await rpc(cash, "entregar", { id: order.id });
  assert.equal(delivered.status, "Entregado");
  assert.equal(delivered.paid, false);
  for (const station of [cash, admin]) {
    const snapshot = await state(station);
    assert.equal(snapshot.summary.active, 1);
    assert.equal(snapshot.summary.collected, 0);
  }
  await assert.rejects(rpc(admin, "cerrar_jornada", {}), /Existen pedidos activos/);

  const paid = await rpc(cash, "cobrar", { id: order.id, method: "efectivo" });
  assert.equal(paid.status, "Entregado");
  assert.equal(paid.paid, true);
  const snapshot = await state(cash);
  assert.equal(snapshot.summary.active, 0);
  assert.equal(snapshot.summary.collected, order.total);
  await assert.rejects(
    rpc(cash, "cobrar", { id: order.id, method: "efectivo" }),
    /ya fue cobrado/,
  );
  const closed = await rpc(admin, "cerrar_jornada", {});
  assert.notEqual(closed.businessDay, snapshot.businessDay);
}
async function purchases() {
  const { id } = await rpc(admin, "crear_compra", {
    items: [{ ingredientId: "INS-01", quantity: 500 }],
    reason: "Compra de prueba",
  });
  await rpc(admin, "recibir_compra", { id });
  await assert.rejects(rpc(admin, "recibir_compra", { id }));
  assert.equal(stock(await state(admin)), 3000);
  await takeOfficialOrders(cash);
  const s = await state(admin);
  const proposal = await rpc(admin, "guardar_recomendacion", {
    ...recommend(s),
    version: s.version,
  });
  await rpc(admin, "registrar_merma", {
    ingredientId: "INS-01",
    quantity: 10,
    reason: "Recorte adicional",
  });
  await assert.rejects(
    rpc(admin, "revisar_recomendacion", {
      id: proposal.id,
      decision: "Aprobada",
      reason: "Cantidad revisada",
    }),
    /desactualizada/i,
  );
}
try {
  await reset(admin);
  await official();
  await permissions();
  await planPermissions({ anonymous, admin, cash, cook, bar });
  await planDecisions(admin, cash);
  console.log("Supuestos, revisión única y permisos del plan: OK");
  console.log("Escenario oficial, valores exactos y permisos: OK");
  await reset(admin);
  await race();
  console.log("Dos pedidos simultáneos: un ganador y stock íntegro");
  await reset(admin);
  await retryAndCancel();
  console.log("Idempotencia, costo histórico y cancelación: OK");
  await reset(admin);
  await deliverThenCollect();
  console.log("Entrega antes del cobro y cierre de jornada: OK");
  await reset(admin);
  await purchases();
  console.log("Recepción única y propuesta desactualizada: OK");
} finally {
  await reset(admin);
  const restored = await state(admin);
  assert.equal(restored.summary.orders, 0);
  assert.equal(restored.products[0].price, 28);
  assert.deepEqual(restored.counts, []);
  assert.deepEqual(restored.salePrices, []);
  assert.equal(restored.orderTimePilot, null);
}
