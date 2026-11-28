import test from "node:test";
import assert from "node:assert/strict";
import { commitAndSync, operationKey } from "../web/src/shared/operations.js";

test("un pedido confirmado sigue siendo éxito si falla refrescar la pantalla", async () => {
  let commits = 0;
  const outcome = await commitAndSync(
    async () => {
      commits++;
      return { id: 101 };
    },
    async () => {
      throw new Error("Conexión interrumpida");
    },
  );
  assert.equal(outcome.result.id, 101);
  assert.equal(outcome.synchronized, false);
  assert.equal(commits, 1);
});
test("genera clave en HTTP de red local sin crypto.randomUUID", () => {
  const fallback = {
    getRandomValues: (array) => {
      array.fill(17);
      return array;
    },
  };
  assert.match(operationKey(fallback), /^[a-f0-9]{32}$/);
  assert.equal(
    operationKey({ randomUUID: () => "uuid-del-navegador" }),
    "uuid-del-navegador",
  );
});
test("un rechazo de creación se propaga y no intenta sincronizar", async () => {
  let syncs = 0;
  await assert.rejects(
    commitAndSync(
      async () => {
        throw new Error("Stock insuficiente");
      },
      async () => {
        syncs++;
      },
    ),
    /Stock/,
  );
  assert.equal(syncs, 0);
});
