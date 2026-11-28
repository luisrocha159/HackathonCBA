import test from "node:test";
import assert from "node:assert/strict";
import {
  cash,
  number,
  pct,
  percentagePoints,
  quantity,
  dateLabel,
} from "../web/src/i18n/format.ts";
import { strings } from "../web/src/i18n/index.ts";

test("es-BO y en-US agrupan cantidades de cuatro y más dígitos", () => {
  assert.equal(quantity("es", 2970, "g"), "2.970 g");
  assert.equal(quantity("en", 2970, "g"), "2,970 g");
  assert.equal(quantity("en", 92, "unid"), "92 units");
  assert.equal(number("es", 12000.5, 1), "12.000,5");
  assert.equal(cash("es", 18502.32), "Bs 18.502,32");
  assert.equal(cash("en", 18502.32), "Bs 18,502.32");
});
test("se redondea solo al presentar el costo exacto y la caída en puntos", () => {
  assert.equal(cash("es", 9.545), "Bs 9,55");
  assert.equal(cash("es", 10.425), "Bs 10,43");
  assert.equal(cash("es", 10.425, 4), "Bs 10,4250");
  assert.equal(pct("es", 55.2857), "55,3%");
  assert.equal(percentagePoints("es", -4), "−4,0 pp");
  assert.equal(percentagePoints("en", -4.6), "−4.6 pp");
});
test("fechas civiles e instantes usan la zona horaria de Bolivia", () => {
  assert.equal(
    dateLabel("es", "2026-11-27"),
    dateLabel("es", "2026-11-28T02:10:00Z"),
  );
  assert.equal(dateLabel("en", "2026-11-28T02:10:00Z", true), "22:10");
});
test("las tres secciones comparten las mismas claves en ambos idiomas", () => {
  for (const section of ["app", "ops", "admin"] as const)
    assert.deepEqual(
      Object.keys(strings("es")[section]).sort(),
      Object.keys(strings("en")[section]).sort(),
    );
  assert.equal(strings("en").ops.confirmed, "Order confirmed");
});

test("las notificaciones de existencias conservan el insumo y sus cantidades en inglés", async () => {
  const { apiMessage } = await import("../web/src/i18n/errors.ts");
  assert.equal(
    apiMessage(
      "Stock insuficiente de Carne de res: disponible 2500 g, requerido 3000.",
      "en",
    ),
    "Insufficient stock: Beef. Available 2,500 g, required 3,000.",
  );
  assert.equal(
    apiMessage("Reconnect to make this change.", "es"),
    "Esta acción requiere conexión.",
  );
});
