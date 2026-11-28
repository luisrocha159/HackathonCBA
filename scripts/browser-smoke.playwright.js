import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { createApp } from "../server/http.js";
import { createStore } from "../server/store.js";

// Flujo complementario. Utilizar con una instancia temporal y sin pedidos.
export async function verifyOperations(page, base) {
  const go = (hash) => page.goto(base + "/#" + hash);
  const state = () =>
    page.evaluate(async () => (await fetch("/api/state")).json());
  const check = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const dialog = page.getByRole("dialog");
  async function submit() {
    await dialog.locator("[type=submit]").click();
    await dialog.waitFor({ state: "hidden" });
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(base);
  await page.locator("[data-role=admin]").click();
  await dialog.locator("[name=pin]").fill("1234");
  await submit();
  await go("demo");
  await button("Aplicar alza de la carne").click();
  await button("Ingresar los tres pedidos").click();
  await page.waitForFunction(
    async () =>
      (await (await fetch("/api/state")).json()).summary.sales === 504,
  );
  const initial = await state();
  for (const [id, balance] of [
    ["INS-01", 440],
    ["INS-11", 500],
    ["INS-12", 44],
    ["INS-13", 92],
  ]) {
    check(
      initial.ingredients.find((i) => i.id === id).stock === balance,
      "Saldo incorrecto de " + id,
    );
  }
  check(
    initial.products
      .slice(0, 3)
      .map((p) => p.cost)
      .join(",") === "12.52,17,10.43",
    "Costos incorrectos",
  );
  for (const area of ["Cocina", "Barra"]) {
    await go(area === "Cocina" ? "kitchen" : "bar");
    for (const id of [101, 102, 103]) {
      const advance = page.getByTestId("advance-" + area + "-" + id);
      await advance.click();
      await advance.filter({ hasText: "Marcar listo" }).click();
      await advance.waitFor({ state: "detached" });
    }
  }
  await go("cash");
  await page.getByTestId("cash-active").click();
  for (const id of [101, 102, 103]) {
    const order = page.locator(".ops-order-row").filter({
      has: page.getByRole("heading", { name: "#" + id, exact: true }),
    });
    await order.getByRole("button", { name: "Cobrar" }).click();
    await dialog.locator("select").selectOption("qr");
    await submit();
    await order.getByRole("button", { name: "Entregar" }).click();
    await order.waitFor({ state: "detached" });
  }
  const closed = await state();
  check(
    closed.summary.collected === 504 && closed.summary.active === 0,
    "Cobro o entrega incompletos",
  );
  await go("panel");
  await button("Cerrar jornada").click();
  await submit();
  const next = await state();
  check(
    next.businessDay === "2026-11-29" && next.summary.sales === 0,
    "Jornada incorrecta",
  );
  check(
    await page.evaluate(
      async () => (await (await fetch("/api/forecast")).json()).days === 2,
    ),
    "El modelo no aprendió de la jornada",
  );
  await go("demo");
  await button("Restaurar escenario").click();
  await dialog.locator("input").fill("RESTAURAR");
  await submit();
  await go("cash");
  await page.getByTestId("add-PROD-01").click();
  const key = () =>
    page.evaluate(
      () => JSON.parse(sessionStorage.getItem("valle-draft")).orderKey,
    );
  const oldKey = await key();
  let failRead = false,
    interruptedReads = 0;
  await page.route("**/api/state", (route) => {
    if (!failRead) return route.continue();
    interruptedReads++;
    return route.abort("failed");
  });
  await page.route("**/api/orders", async (route) => {
    const response = await route.fetch();
    failRead = true;
    await route.fulfill({ response });
  });
  await page.getByTestId("confirm-order").click();
  await page.waitForFunction(
    () =>
      Object.keys(JSON.parse(sessionStorage.getItem("valle-draft")).cart)
        .length === 0,
  );
  check(
    interruptedReads > 0,
    "Debe interrumpirse la sincronización de la venta",
  );
  check((await key()) !== oldKey, "Clave de operación reutilizada");
  await page.unroute("**/api/orders");
  await page.unroute("**/api/state");
  await page.getByTestId("add-PROD-01").click();
  await page.getByTestId("confirm-order").click();
  await page.waitForFunction(
    async () => (await (await fetch("/api/state")).json()).summary.orders === 2,
  );
  await go("inventory");
  await button("Registrar merma").click();
  await dialog.locator("[name=quantity]").fill("10");
  await dialog.locator("textarea").fill("Recorte de verificación");
  await submit();
  const before = (await state()).ingredients[0].stock;
  check(before === 2210, "La merma no descontó 10 g después de dos pedidos");
  await go("intelligence");
  await button("Generar propuesta").click();
  await button("Rechazar").click();
  await dialog.locator("textarea").fill("Revisar las cantidades de compra");
  await submit();
  await button("Generar propuesta").click();
  await button("Aprobar").click();
  await dialog.locator("textarea").fill("Presupuesto y cantidades revisados");
  await submit();
  const pending = await state();
  check(
    pending.purchases.length === 1 && pending.ingredients[0].stock === before,
    "La aprobación debe crear una compra pendiente",
  );
  await go("inventory");
  await page
    .locator(".adm-tabs")
    .getByRole("button", { name: /Compras/ })
    .click();
  await button("Confirmar recepción").click();
  await submit();
  check(
    (await state()).ingredients[0].stock > before,
    "Recepción sin entrada de carne",
  );
  const stockAfterReceipt = (await state()).ingredients[0].stock;
  await go("cash");
  await page.getByTestId("cash-active").click();
  const firstOrder = page
    .locator(".ops-order-row")
    .filter({ has: page.getByRole("heading", { name: "#101", exact: true }) });
  await firstOrder.getByRole("button", { name: "Cancelar pedido" }).click();
  await dialog.locator("textarea").fill("Cancelación de verificación");
  await submit();
  await firstOrder.waitFor({ state: "detached" });
  const cancelled = await state();
  check(
    cancelled.orders.find((o) => o.id === 101).status === "Cancelado" &&
      cancelled.ingredients[0].stock === stockAfterReceipt + 140,
    "La cancelación debe devolver el consumo de carne",
  );
}

async function main() {
  const store = createStore(":memory:");
  const server = createApp({ store, pins: { admin: "1234" } });
  let browser;
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = "http://127.0.0.1:" + server.address().port;
    try {
      browser = await chromium.launch({ channel: "chrome" });
    } catch (error) {
      if (!/distribution|executable|installed/i.test(error.message))
        throw error;
      browser = await chromium.launch();
    }
    const context = await browser.newContext({
      serviceWorkers: "block",
      locale: "es-BO",
      timezoneId: "America/La_Paz",
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await verifyOperations(page, base);
    if (errors.length) throw new Error(errors.join("\n"));
    console.log(
      "Operaciones verificadas en una instancia temporal con Playwright.",
    );
  } finally {
    await browser?.close();
    if (server.listening)
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    store.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
