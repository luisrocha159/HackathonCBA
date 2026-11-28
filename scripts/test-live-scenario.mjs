import assert from "node:assert/strict";
import { saleRows } from "./official-data.mjs";
import { rpc, state } from "./test-client.mjs";

export function updateBeefPrice(admin) {
  return rpc(admin, "cambiar_precio", {
    ingredientId: "INS-01",
    supplierId: "PROV-01",
    unitCost: 0.056,
  });
}

export async function takeOfficialOrders(cash) {
  const orders = new Map();
  for (const [ref, , destination, productId, quantity] of saleRows) {
    const id = Number(ref.slice(4));
    if (id < 101) continue;
    if (!orders.has(id)) {
      const table = Number(/^Mesa (\d+)$/.exec(destination)?.[1]) || null;
      orders.set(id, {
        key: "manual-test-" + id,
        mode: table ? "mesa" : "llevar",
        table,
        items: [],
      });
    }
    orders.get(id).items.push({ productId, quantity: Number(quantity) });
  }
  for (const [id, payload] of orders) {
    const receipt = await rpc(cash, "crear_pedido", payload);
    assert.equal(receipt.id, id);
    assert.equal(receipt.officialDemo, false);
  }
}

export async function advanceOfficialTickets(admin) {
  const { tickets } = await state(admin);
  for (const { id, orderId } of tickets) {
    if (orderId !== 102 && orderId !== 103) continue;
    await rpc(admin, "avanzar_comanda", { id, status: "En preparación" });
    if (orderId === 103) {
      await rpc(admin, "avanzar_comanda", { id, status: "Listo" });
    }
  }
}
