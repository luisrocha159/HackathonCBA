import assert from "node:assert/strict";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { stockRows } from "./official-data.mjs";
import { reset, state, station } from "./test-client.mjs";

const terminal = createInterface({ input: stdin, output: stdout });
let confirmation;
try {
  confirmation = await terminal.question(
    "Esto elimina los cambios de la jornada en llajta-pass (mwubilvziwyuvlnpvred). Escribe RESTAURAR para confirmar: ",
  );
} finally {
  terminal.close();
}
if (confirmation !== "RESTAURAR") {
  console.error("Restauración cancelada.");
  process.exitCode = 1;
} else {
  const admin = await station("admin");
  await reset(admin);
  const restored = await state(admin);
  assert.equal(restored.businessDay, "2026-11-28");
  assert.equal(restored.summary.sales, 0);
  assert.equal(restored.summary.orders, 0);
  assert.equal(restored.products.length, 5);
  assert.equal(restored.ingredients.length, stockRows.length);
  const balances = stockRows.map(([id, , unit, , cost, balance]) => {
    const item = restored.ingredients.find((row) => row.id === id);
    assert.ok(item, id);
    const startingBalance = Number(balance.split(" ")[0].replaceAll(",", ""));
    assert.equal(item.unit, unit, id);
    assert.equal(item.stock, startingBalance, id);
    assert.equal(item.unitCost, Number(cost.split(" ")[0]), id);
    return { Insumo: item.name, Saldo: item.stock, Unidad: item.unit };
  });
  console.log("Jornada 28/11/2026 · Ventas Bs 0,00");
  console.table(balances);
}
