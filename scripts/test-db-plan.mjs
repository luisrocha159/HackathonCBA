import assert from "node:assert/strict";
import seed from "../web/src/ai/assumptions.json" with { type: "json" };
import { recommend } from "../web/src/ai/purchases.ts";
import { rpc, state } from "./test-client.mjs";

export async function planPermissions({ anonymous, admin, cash, cook, bar }) {
  const tables = ["supuestos", "conteos", "historial_precios_venta", "uso_copiloto"];
  for (const client of [anonymous, cash, cook, bar, admin]) {
    for (const table of tables)
      assert.ok((await client.from(table).select("*").limit(1)).error, table);
    await assert.rejects(rpc(client, "finalizar_consulta_copiloto", {
      id: "00000000-0000-0000-0000-000000000000", validation: "falso",
    }), /42501/);
    if (client === admin) continue;
    for (const name of ["registrar_tiempo_pedido", "editar_supuesto", "registrar_conteo", "cambiar_precio_venta",
      "guardar_recomendacion", "revisar_recomendacion", "reservar_consulta_copiloto"]) {
      await assert.rejects(rpc(client, name, name === "reservar_consulta_copiloto" ? undefined : {}), /42501/);
    }
    if (client === anonymous) continue;
    const s = await state(client);
    for (const key of ["assumptions", "counts", "salePrices", "copilotUsage", "closedDays", "orderTimePilot"])
      assert.equal(s[key], undefined, key);
    assert.ok(s.products.every((p) => !Object.hasOwn(p, "originalPrice")));
  }
}

export async function planDecisions(admin, cash) {
  const latest = () => state(admin);
  const version = async () => (await latest()).version;
  const save = async (data) => rpc(admin, "guardar_recomendacion", { ...data, version: await version() });
  const review = (id, decision = "Aprobada") => rpc(admin, "revisar_recomendacion", {
    id, decision, reason: "Ensayo de revisión humana",
  });
  const count = async (physical) => rpc(admin, "registrar_conteo", {
    ingredientId: "INS-01", physical, version: await version(),
  });
  const edit = async (key, value) => rpc(admin, "editar_supuesto", { key, value, version: await version() });
  const price = (id) => rpc(admin, "cambiar_precio_venta", { id, reason: "Costo del insumo revisado" });

  const before = await latest();
  const byKey = (a, b) => a.key.localeCompare(b.key);
  const assumptions = before.assumptions.map(({ changedAt, ...fields }) => {
    assert.ok(Number.isFinite(Date.parse(changedAt)));
    return fields;
  });
  assert.deepEqual(assumptions.sort(byKey), [...seed].sort(byKey));
  assert.deepEqual(before.closedDays, ["2026-11-27"]);
  assert.equal(before.summary.sales, 504);
  assert.equal(before.ingredients[0].stock, 440);
  assert.equal(before.orderTimePilot, null);
  await assert.rejects(rpc(admin, "registrar_tiempo_pedido", { seconds: 0 }));
  const pilot = await rpc(admin, "registrar_tiempo_pedido", { seconds: 48.5 });
  const measuredTime = (await latest()).orderTimePilot;
  assert.equal(measuredTime.seconds, 48.5);
  assert.equal(Date.parse(measuredTime.recordedAt), Date.parse(pilot.recordedAt));
  await edit("weekend", 1.5);
  assert.equal((await latest()).assumptions.find((s) => s.key === "weekend").value, 1.5);
  await assert.rejects(edit("elasticityLow", 0));
  await assert.rejects(edit("profile.12", 1));
  await assert.rejects(edit("life.INS-01", 1.5));
  await assert.rejects(rpc(admin, "editar_supuesto", { key: "weekend", value: 1, version: before.version }), /desactualizada/i);
  await assert.rejects(count(-1));
  await assert.rejects(count(0.5));

  const countId = (await count(300)).id;
  let s = await latest();
  assert.deepEqual([s.counts[0].theoretical, s.counts[0].physical, s.counts[0].difference, s.ingredients[0].stock],
    [440, 300, -140, 440]);
  const anomaly = await save({ type: "anomalías", countId });
  const results = await Promise.allSettled([review(anomaly.id), review(anomaly.id)]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  s = await latest();
  assert.equal(s.ingredients[0].stock, 300);
  assert.equal(s.counts[0].status, "Aprobada");
  assert.equal(s.movements.filter((m) => m.type === "ajuste").length, 1);
  await assert.rejects(save({ type: "anomalías", countId }));
  const rejection = await save({ type: "anomalías", countId: (await count(0)).id });
  await review(rejection.id, "Rechazada");
  s = await latest();
  assert.equal(s.counts[0].status, "Rechazada");
  assert.equal(s.ingredients[0].stock, 300);

  const stale = await save({ type: "demanda" });
  await edit("weekend", 1.45);
  await assert.rejects(review(stale.id), /desactualizada/i);
  await review(stale.id, "Rechazada");
  const demand = await save({ type: "demanda" });
  await review(demand.id);
  await assert.rejects(review(demand.id), /ya revisada/i);

  const originalMargin = s.products[0].baseMargin;
  await assert.rejects(save({ type: "precios", productId: "PROD-01", newPrice: 200 }));
  let p = await save({ type: "precios", productId: "PROD-01", newPrice: 29 });
  await assert.rejects(review(p.id));
  await edit("weekend", 1.4);
  await assert.rejects(price(p.id), /desactualizada/i);
  await review(p.id, "Rechazada");
  p = await save({ type: "precios", productId: "PROD-01", newPrice: 29 });
  assert.equal((await latest()).products[0].price, 28);
  await price(p.id);
  await assert.rejects(price(p.id), /ya revisada/i);
  s = await latest();
  assert.equal(s.summary.sales, 504);
  assert.equal(s.products[0].price, 29);
  assert.equal(s.products[0].originalPrice, 28);
  assert.equal(s.products[0].baseMargin, originalMargin);
  assert.deepEqual([s.salePrices[0].newPrice, s.salePrices[0].oldPrice, s.salePrices[0].recommendationId], [29, 28, p.id]);
  assert.equal(s.salePrices[0].exactCost, 12.52);
  const duplicateHike = await save({ type: "precios", productId: "PROD-01", newPrice: 30 });
  await assert.rejects(price(duplicateHike.id), /costo no ha subido/i);
  await review(duplicateHike.id, "Rechazada");
  const order = await rpc(cash, "crear_pedido", {
    key: "fase3-precio", mode: "mesa", table: 1, items: [{ productId: "PROD-01", quantity: 1 }],
  });
  assert.equal(order.items[0].price, 29);
  s = await latest();
  assert.equal(s.orders.find((entry) => entry.id === 101).items[0].price, 28);
  assert.equal(s.summary.sales, 533);

  const proposal = recommend(s);
  const pending = await save(proposal);
  await edit("weekend", 1.35);
  await assert.rejects(review(pending.id), /desactualizada/i);
  await assert.rejects(rpc(admin, "guardar_recomendacion", { ...proposal, version: s.version }), /desactualizada/i);
  s = await latest();
  const fresh = await save(recommend(s));
  const reviewed = await review(fresh.id);
  assert.ok(reviewed.purchase.id);
  await assert.rejects(review(fresh.id), /ya revisada/i);
  const after = await latest();
  assert.deepEqual(after.ingredients.map((i) => i.stock), s.ingredients.map((i) => i.stock));
  assert.equal(after.purchases.find((i) => i.id === reviewed.purchase.id).status, "Pendiente");
  assert.ok(after.audit.some((entry) => entry.action === "supuesto"));
  const waste = await rpc(admin, "registrar_merma", { ingredientId: "INS-01", quantity: 1, reason: "Recorte observado" });
  const measured = await latest();
  assert.equal(measured.wastes.find((w) => w.id === waste.id).businessDay, s.businessDay);
  const observation = await save({ type: "anomalías", wasteId: waste.id });
  await review(observation.id);
  assert.equal((await latest()).ingredients[0].stock, measured.ingredients[0].stock);
}
