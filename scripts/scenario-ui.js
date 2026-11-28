// Playwright usa el build de producción y sesiones Supabase independientes por puesto.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect as playwrightExpect } from "playwright/test";
import { preview } from "vite";
import { station as apiStation, reset, state } from "./test-client.mjs";

import { actionConfirmation, followConfirmation, purchaseCard, verifyPlan } from "./scenario-plan.js";
const evidence = new URL("../tmp/verificacion-cierre-local/", import.meta.url);
const expect = playwrightExpect.configure({ timeout: 18_000 });
const api = await apiStation("admin");
const app = await preview({
  configFile: "web/vite.config.ts",
  preview: { port: 0, host: "127.0.0.1" },
  logLevel: "error",
});
const origin = "http://127.0.0.1:" + app.httpServer.address().port;
const errors = [],
  latencies = [],
  signals = new Map();
const supabaseHost = new URL(process.env.VITE_SUPABASE_URL).host;
const orderIds = [101, 102, 103];
let browser, disconnected;
async function capture(page, name, target) {
  const path = new URL(name + ".png", evidence).pathname;
  await page.evaluate(() => document.fonts.ready);
  if (target) await target.screenshot({ path });
  else {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path, fullPage: true });
  }
}
async function station(role, pin) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "es-BO",
    timezoneId: "America/La_Paz",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (e) =>
      console.error("CSP " + e.effectiveDirective),
    ),
  );
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (
      disconnected === page &&
      /ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|network error|Failed to fetch|ERR_FAILED|WebSocket is closed|connection (?:failed|interrupted)/i.test(
        msg.text(),
      )
    )
      return;
    // URLs de Realtime pueden incluir la credencial pública del navegador.
    errors.push(msg.text().split("?")[0]);
  });
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (
      ["http:", "https:", "wss:"].includes(url.protocol) &&
      url.host !== supabaseHost &&
      url.origin !== origin
    )
      errors.push("Origen inesperado: " + url.origin);
  });
  page.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      const frame = typeof payload === "string" ? payload : payload.toString();
      if (
        frame.includes("postgres_changes") &&
        frame.includes("sincronizacion") &&
        frame.includes("UPDATE")
      )
        signals.set(page, (signals.get(page) ?? 0) + 1);
    }),
  );
  await page.goto(origin);
  await page.locator('[data-role="' + role + '"]').click();
  const dialog = page.getByRole("dialog");
  for (const digit of pin)
    await dialog.getByRole("button", { name: digit, exact: true }).click();
  await dialog.locator("[type=submit]").click();
  if (role === "caja") await expect(page.getByTestId("cash")).toBeVisible();
  else await expect(page.locator("#work h1").first()).toBeVisible();
  return page;
}
async function switchLanguage(page, from, to) {
  const label = { ES: "Idioma", EN: "Language" };
  const group = page.getByRole("group", { name: label[from], exact: true });
  await expect(group.getByRole("button", { name: from, pressed: true })).toBeVisible();
  await group.getByRole("button", { name: to, pressed: false }).click();
  const updated = page.getByRole("group", { name: label[to], exact: true });
  await expect(updated.getByRole("button", { name: to, pressed: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", to.toLowerCase());
}
async function updateBeefPrice(admin) {
  await admin.goto(origin + "/#costs");
  const name = "Actualizar precio de insumo";
  await admin.getByRole("button", { name, exact: true }).click();
  const dialog = admin.getByRole("dialog", { name, exact: true });
  await dialog.locator('[name="ingredientId"]').selectOption("INS-01");
  await dialog.locator('[name="price"]').fill("56");
  await dialog.getByRole("button", { name: "Guardar precio", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(admin.getByTestId("cost-change-INS-01")).toContainText("Bs 56,00");
}
async function place(cash, cook, bar, id, table, items, total) {
  const start = performance.now();
  await cash.getByTestId(table ? "mode-mesa" : "mode-llevar").click();
  if (table) await cash.getByTestId("table-" + table).click();
  for (const [n, qty] of items)
    for (let i = 0; i < qty; i++)
      await cash.getByTestId("add-PROD-0" + n).click();
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs " + total);
  const response = cash.waitForResponse(
    (r) =>
      r.url().endsWith("/rpc/crear_pedido") && r.request().method() === "POST",
  );
  await cash.getByTestId("confirm-order").click();
  const saved = await response;
  assert.equal(saved.ok(), true);
  assert.equal((await saved.json()).id, id);
  await Promise.all([
    expect(cash.getByText("Pedido confirmado #" + id, { exact: true })).toBeVisible(),
    expect(cook.getByTestId("ticket-Cocina-" + id)).toContainText("Pedido #" + id),
    expect(bar.getByTestId("ticket-Barra-" + id)).toContainText("Pedido #" + id),
  ]);
  latencies.push({
    pedido: id,
    entrada_ms: Math.round(performance.now() - start),
  });
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 0,00");
}
async function online() {
  const admin = await station("admin", "1234");
  await admin.goto(origin + "/#inventory/moves");
  const history = admin.locator(".inventory-history");
  for (const [id, mode, total] of [
    ["098", "Mesa 2", "76,00"],
    ["099", "Para llevar", "70,00"],
    ["100", "Mesa 4", "66,00"],
  ]) {
    const record = history.locator(".inventory-history-orders > li").filter({
      hasText: "#" + id,
    });
    await expect(record).toContainText(mode + " · Entregado");
    await expect(record).toContainText("Total Bs " + total);
  }
  for (const id of ["MER-01", "MER-02", "MER-03", "MER-04", "MER-05", "MER-06"])
    await expect(history.getByText(id, { exact: true })).toBeVisible();
  const officialPrice = history.locator(".inventory-price-feature");
  await expect(officialPrice).toContainText("PH-04");
  await expect(officialPrice.locator("time")).toHaveAttribute("datetime", /^2026-11-27/);
  await expect(officialPrice).toContainText("Bs 48,00/kg");
  await expect(officialPrice).toContainText("Bs 56,00/kg");
  await capture(admin, "historial-paquete-oficial");
  await updateBeefPrice(admin);
  await admin.goto(origin + "/#command");
  const [cash, cook, bar] = await Promise.all([
    station("caja", "1111"),
    station("cocina", "2222"),
    station("barra", "3333"),
  ]);
  await place(
    cash,
    cook,
    bar,
    101,
    3,
    [
      [1, 6],
      [4, 4],
    ],
    "208,00",
  );
  const tableThree = cash.getByTestId("table-3");
  await expect(tableThree).toHaveAttribute("data-table-status", "delivery");
  await expect(tableThree).toHaveAccessibleName(/^Mesa 3 · Por entregar · \d{2,}:[0-5]\d$/);
  const timer = tableThree.locator("small");
  const elapsed = await timer.innerText();
  await expect(timer).not.toHaveText(elapsed);
  await place(
    cash,
    cook,
    bar,
    102,
    null,
    [
      [1, 4],
      [3, 4],
      [5, 2],
    ],
    "216,00",
  );
  await place(
    cash,
    cook,
    bar,
    103,
    1,
    [
      [3, 2],
      [4, 2],
      [5, 2],
    ],
    "80,00",
  );
  const tableOne = cash.getByTestId("table-1");
  const collections = cash.getByTestId("cash-collections");
  await expect(tableOne).toHaveAttribute("data-table-status", "delivery");
  await expect(collections).toHaveAccessibleName("Por cobrar 0 mesas");
  await switchLanguage(cash, "ES", "EN");
  await expect(
    cash.getByText("Order confirmed #103", { exact: true }),
  ).toBeVisible();
  await expect(tableThree).toHaveAccessibleName(/^Table 3 · Awaiting delivery · \d{2,}:[0-5]\d$/);
  await switchLanguage(cash, "EN", "ES");
  await capture(cash, "recorrido-mesas-ocupadas", tableThree.locator("../.."));
  for (const [page, es, en] of [
    [admin, "Centro de mando", "Command center"],
    [cook, "Cocina", "Kitchen"],
    [bar, "Barra", "Bar"],
  ]) {
    await expect(page.getByRole("heading", { level: 1, name: es, exact: true })).toBeVisible();
    await switchLanguage(page, "ES", "EN");
    await expect(page.getByRole("heading", { level: 1, name: en, exact: true })).toBeVisible();
    await switchLanguage(page, "EN", "ES");
  }
  const cashOrders = cash.getByRole("dialog", { name: "Pedidos activos", exact: true });
  await cash.getByTestId("cash-active").click();
  for (const id of orderIds) {
    await expect(cashOrders.getByRole("heading", { name: "#" + id, exact: true })).toBeVisible();
    await expect(admin.getByRole("heading", { name: new RegExp(`^#${id}\\b`) })).toBeVisible();
  }
  await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 504,00");
  await expect(admin.getByTestId("ai-command-strip")).toBeVisible();
  await capture(admin, "recorrido-centro-de-mando");
  await admin.goto(origin + "/#inventory");
  for (const [id, balance] of [
    ["01", "440 g"],
    ["11", "500 g"],
    ["12", "44 unid"],
    ["13", "92 unid"],
  ])
    await expect(
      admin
        .getByTestId("stock-INS-" + id)
        .locator("td")
        .first(),
    ).toContainText(balance);
  await admin.goto(origin + "/#costs");
  for (const [id, cost, margin, delta] of [
    ["01", "12,52", "55,3", "−4,0 pp"],
    ["02", "17,00", "51,4", "−4,6 pp"],
    ["03", "10,43", "52,6", "−4,0 pp"],
  ]) {
    const row = admin.getByTestId("cost-PROD-" + id);
    const current = row.locator(".costs-compare > strong");
    await expect(current.nth(0)).toContainText("Bs " + cost);
    await expect(current.nth(1)).toContainText(margin + "%");
    await expect(row.getByTestId("delta-PROD-" + id)).toHaveText(delta);
  }
  await capture(admin, "recorrido-costos");
  for (const [page, area] of [
    [cook, "Cocina"],
    [bar, "Barra"],
  ]) {
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    disconnected = page;
    await page.context().setOffline(true);
    try {
      await page.reload();
      await expect(page.getByTestId("offline-notice")).toBeVisible();
      await expect(page.getByTestId("advance-" + area + "-101")).toBeDisabled();
    } finally {
      await page.context().setOffline(false);
    }
    await expect(page.getByTestId("offline-notice")).toHaveCount(0);
    disconnected = null;
    for (const id of orderIds) {
      const advance = page.getByTestId("advance-" + area + "-" + id);
      await expect(advance).toHaveText("Comenzar");
      await advance.click();
      await advance.filter({ hasText: "Marcar listo" }).click();
      await expect(advance).toHaveCount(0);
      await expect(page.getByTestId("ticket-" + area + "-" + id)).toContainText("Listo");
    }
  }
  await cashOrders.getByRole("button", { name: "Volver", exact: true }).click();
  await admin.goto(origin + "/#command");
  const ready = cash.getByTestId("cash-ready-alert");
  await expect(ready.getByRole("alert")).toContainText("Pedido #101 · Mesa 3");
  await switchLanguage(cash, "ES", "EN");
  await expect(ready.getByRole("alert")).toContainText("Order #101 · Table 3");
  await expect(ready.getByRole("button", { name: "Accept and mark delivered", exact: true })).toBeEnabled();
  await switchLanguage(cash, "EN", "ES");
  await ready.getByRole("button", { name: "Aceptar y entregar", exact: true }).click();
  await expect(cash.getByText("Pedido entregado #101", { exact: true })).toBeVisible();
  await expect(tableThree).toHaveAttribute("data-table-status", "payment");
  await expect(tableThree).toHaveAccessibleName(/^Mesa 3 · Por cobrar · \d{2,}:[0-5]\d$/);
  await expect(tableOne).toHaveAttribute("data-table-status", "delivery");
  await expect(collections).toHaveAccessibleName("Por cobrar 1 mesa");
  await expect(admin.getByText("Entregado · Por cobrar", { exact: true })).toBeVisible();
  const delivered = await state(api);
  const order101 = delivered.orders.find((order) => order.id === 101);
  assert.equal(order101.status, "Entregado");
  assert.equal(order101.paid, false);
  assert.equal(delivered.summary.collected, 0);

  await expect(ready.getByRole("alert")).toContainText("Pedido #102 · Para llevar");
  await ready.getByRole("button", { name: "Aceptar y entregar", exact: true }).click();
  await expect(cash.getByText("Pedido entregado #102", { exact: true })).toBeVisible();
  await expect(collections).toHaveAccessibleName("Por cobrar 1 mesa · 1 para llevar");
  await switchLanguage(cash, "ES", "EN");
  await expect(collections).toHaveAccessibleName("Unpaid 1 table · 1 takeaway");
  await switchLanguage(cash, "EN", "ES");

  await collections.click();
  const unpaid = cashOrders.getByRole("button", { name: "Por cobrar 2", pressed: true, exact: true });
  await expect(unpaid).toBeVisible();
  const cashOrder = (id) => cashOrders.locator(".ops-order-row").filter({
    has: cash.getByRole("heading", { name: "#" + id, exact: true }),
  });
  await expect(cashOrder(103)).toHaveCount(0);
  await expect(cashOrder(101).getByText("Entregado", { exact: true })).toBeVisible();
  await expect(cashOrder(101).getByText("Por cobrar", { exact: true })).toBeVisible();
  await capture(cash, "recorrido-entregado-por-cobrar", cashOrder(101));
  await capture(cash, "recorrido-cobros-pendientes", cashOrders);

  async function collect(id, total) {
    await cashOrder(id).getByRole("button", { name: "Cobrar", exact: true }).click();
    const payment = cash.getByRole("dialog", { name: "Cobrar #" + id, exact: true });
    await expect(payment).toContainText("Bs " + total);
    await payment.locator("select").selectOption("qr");
    await payment.locator("[type=submit]").click();
    await expect(payment).toHaveCount(0);
  }
  await collect(101, "208,00");
  await expect(cashOrder(101)).toHaveCount(0);
  await expect(tableThree).toHaveAccessibleName("Mesa 3");
  await expect(collections).toHaveAccessibleName("Por cobrar 0 mesas · 1 para llevar");
  await collect(102, "216,00");
  await expect(cashOrder(102)).toHaveCount(0);
  await expect(cashOrders.getByText("Sin pedidos entregados por cobrar", { exact: true })).toBeVisible();
  await expect(admin.getByText("Entregado · Por cobrar", { exact: true })).toHaveCount(0);
  await cashOrders.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(collections).toHaveAccessibleName("Por cobrar 0 mesas");

  await cash.getByTestId("cash-active").click();
  await collect(103, "80,00");
  await cashOrder(103).getByRole("button", { name: "Entregar", exact: true }).click();
  await expect(cashOrder(103)).toHaveCount(0);
  await cashOrders.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(cashOrders).toHaveCount(0);
  await expect(tableOne).toHaveAccessibleName("Mesa 1");
  await expect(ready).toHaveCount(0);
  await admin.goto(origin + "/#intelligence");
  await admin.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect
    .poll(
      async () =>
        (await state(api)).orders.filter(
          (o) => orderIds.includes(o.id) && o.status === "Entregado",
        ).length,
    )
    .toBe(3);
  const snapshotVersion = (await state(api)).version;
  // El corte representa un puesto al día. La última entrega de caja puede seguir en tránsito.
  await admin.waitForFunction(
    async ({ host, version }) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("el-valle:" + host);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        const rows = await new Promise((resolve, reject) => {
          const request = db
            .transaction("snapshots")
            .objectStore("snapshots")
            .getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        return rows.some(
          (r) => r.state.role === "admin" && r.state.version === version,
        );
      } finally {
        db.close();
      }
    },
    { host: supabaseHost, version: snapshotVersion },
  );
  disconnected = admin;
  await admin.context().setOffline(true);
  try {
    await admin.reload();
    await expect(admin.getByTestId("offline-notice")).toBeVisible();
    await admin.getByRole("button", { name: "Generar propuesta" }).click();
    await expect(
      admin.getByRole("heading", { name: "Borrador de compra local" }),
    ).toBeVisible();
    await expect(admin.getByTestId("ai-draft-beef")).toBeVisible();
    await expect(
      admin.getByRole("button", { name: "Guardar propuesta" }),
    ).toBeDisabled();
    assert.equal((await state(api)).recommendations.length, 0);
  } finally {
    await admin.context().setOffline(false);
  }
  await expect(admin.getByTestId("offline-notice")).toHaveCount(0, {
    timeout: 35000,
  });
  const draftVersion = await admin.evaluate(
    () => JSON.parse(sessionStorage.getItem("valle-purchase-preview")).version,
  );
  const connectedVersion = (await state(api)).version;
  if (draftVersion !== connectedVersion) {
    // Si el estado avanzó durante el corte, la aplicación exige recalcular el borrador.
    await expect(admin.getByTestId("ai-save-purchases")).toBeDisabled();
    await expect(
      admin
        .getByRole("status")
        .filter({
          hasText:
            /regenera|genera de nuevo|vuelve a generar|desactualiz|cambi/i,
        }),
    ).toBeVisible();
    await admin.getByTestId("ai-generate-purchases").click();
  }
  await admin.getByRole("button", { name: "Guardar propuesta" }).click();
  disconnected = null;
  await admin.getByTestId("ai-approve-purchases").click();
  const beforePurchase = await state(api);
  const approval = admin.getByRole("dialog");
  await approval
    .locator("[name=reason]")
    .fill("Cantidades revisadas para el servicio");
  await approval.locator("[type=submit]").click();
  await expect(approval).toHaveCount(0);
  const purchaseConfirmation = await actionConfirmation(admin, "purchases", "Orden de compra creada");
  await capture(admin, "confirmacion-compra", purchaseConfirmation);
  const result = await state(api);
  assert.equal(result.summary.collected, 504);
  assert.equal(result.purchases.length, 1);
  const [purchase] = result.purchases;
  assert.equal(purchase.status, "Pendiente");
  assert.equal(purchase.receivedAt, null);
  assert.ok(result.recommendations.some((row) =>
    row.id === purchase.sourceId && row.type === "compras" && row.status === "Aprobada",
  ));
  assert.deepEqual(result.ingredients.map((row) => row.stock), beforePurchase.ingredients.map((row) => row.stock));
  await followConfirmation(admin, purchaseConfirmation, "Ver compras", "#inventory/purchases");
  await expect(purchaseCard(admin, purchase.id).locator('[aria-current="step"]')).toHaveText("Pendiente");
  await admin.goto(origin + "/#intelligence");
  assert.ok(
    signals.get(cook) > 0 && signals.get(bar) > 0,
    "Cocina y barra deben recibir mensajes de Realtime",
  );
  return {
    plan: await verifyPlan({
      admin,
      cash,
      readState: () => state(api),
      capture,
      purchaseId: purchase.id,
    }),
    latencies,
    idiomas_por_puesto: ["admin", "caja", "cocina", "barra"],
    pedidos_verificados: orderIds,
    entregado_antes_del_cobro: 101,
    entregados_desde_aviso: [101, 102],
    mesas_con_cronometro: [1, 3],
    cobros_pendientes: { mesas: [3], para_llevar: [102] },
    propuesta_generada_sin_red: true,
    puestos_con_cache: ["admin", "caja", "cocina", "barra"],
    ventas: result.summary.sales,
    cobros: result.summary.collected,
    realtime: { cocina: signals.get(cook), barra: signals.get(bar) },
  };
}
async function offline() {
  const cash = await station("caja", "1111");
  const before = await state(api);
  await cash.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(cash.getByTestId("cash")).toBeVisible();
  disconnected = cash;
  await cash.context().setOffline(true);
  try {
    await cash.getByTestId("offline-notice").waitFor();
    await cash.reload({ waitUntil: "domcontentloaded" });
    await expect(cash.getByTestId("cash")).toBeVisible();
    await expect(cash.getByTestId("offline-notice")).toContainText(
      /\d{2}:\d{2}/,
    );

    await cash.getByTestId("add-PROD-05").click();
    await cash.getByTestId("confirm-order").click();
    await expect(cash.getByTestId("queued-order")).toHaveCount(1);

    await cash.reload();
    await expect(cash.getByTestId("queued-order")).toHaveCount(1);
    assert.equal((await state(api)).summary.orders, before.summary.orders);
  } finally {
    await cash.context().setOffline(false);
  }
  await expect(cash.getByTestId("order-queue")).toHaveCount(0, {
    timeout: 30000,
  });
  await expect
    .poll(async () => (await state(api)).summary.orders, { timeout: 30000 })
    .toBe(before.summary.orders + 1);
  await cash.reload();
  await expect(cash.getByTestId("cash")).toBeVisible();
  const after = await state(api);
  assert.equal(after.summary.sales - before.summary.sales, 8);
  assert.equal(after.summary.orders - before.summary.orders, 1);
  disconnected = null;
  return {
    recarga_offline: true,
    cola_persistente: true,
    pedidos_sincronizados: 1,
  };
}
try {
  await mkdir(evidence, { recursive: true });
  await reset(api);
  try {
    browser = await chromium.launch({ channel: "chrome" });
  } catch {
    browser = await chromium.launch();
  }
  const onlyOffline = process.argv.includes("--offline");
  const result = onlyOffline ? {} : await online();
  Object.assign(result, await offline());
  assert.deepEqual(errors, []);
  await writeFile(
    new URL(onlyOffline ? "verificacion-offline.json" : "verificacion-ui.json", evidence),
    JSON.stringify(
      { ...result, errores: 0, navegador: browser.version() },
      null,
      2,
    ) + "\n",
  );
  console.log("UI verificada.", result);
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  await app.close();
  await reset(api);
}
