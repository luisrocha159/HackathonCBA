// Verificación opcional de navegador. Requiere playwright-core y su Chromium.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { once } = require("node:events");

async function run() {
  const { createApp } = await import("../server/http.js");
  const { createStore } = await import("../server/store.js");
  const store = createStore();
  const app = createApp({ store });
  const listen = async port => {
    app.listen(port, "127.0.0.1");
    await once(app, "listening");
  };
  const stop = () => new Promise(resolve => {
    app.close(resolve);
    app.closeAllConnections();
  });
  await listen(0);
  const port = app.address().port;
  const origin = "http://127.0.0.1:" + port;
  let browser;
  try {
    // El navegador sólo puede resolver el servidor del restaurante.
    browser = await chromium.launch({ args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const unexpected = [];
    context.on("request", req => {
      if (new URL(req.url()).origin !== origin) unexpected.push(req.url());
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(origin);
    await page.locator('[data-role="caja"]').click();
    await page.locator('[name="pin"]').fill("1111");
    await page.locator('[type="submit"]').click();
    await page.waitForURL("**/#pedidos");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    assert.equal(await page.locator(".drawer-close").evaluate(el => el === document.activeElement), true);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".mobile-toggle").getAttribute("aria-expanded"), "false");
    await page.getByRole("button", { name: "Nuevo pedido", exact: true }).first().click();
    await page.locator("#menu-search").fill("clasico");
    assert.equal(await page.locator(".product-card:visible").count(), 1);
    await page.getByRole("button", { name: "Añadir Silpancho Clásico", exact: true }).click();
    assert.equal(await page.locator("#menu-search").inputValue(), "clasico");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await stop();
    await page.locator("#network-notice").waitFor();
    await page.locator('[data-action="confirm-order"]').click();
    await page.waitForFunction(() => !document.body.classList.contains("busy"));
    assert.equal(store.state().summary.orders, 0);
    await page.reload();
    await page.getByRole("heading", { name: "Vuelve a conectar con El Valle" }).waitFor();
    assert.match(await page.locator("#offline-draft").innerText(), /1 unidad\b/);
    await listen(port);
    await page.getByRole("button", { name: "Reintentar conexión" }).click();
    await page.locator(".cart-line").waitFor();
    await page.locator('[data-action="confirm-order"]').click();
    await page.waitForURL("**/#pedidos");
    assert.equal(store.state().summary.orders, 1);
    assert.equal(store.state().summary.sales, 28);
    await page.getByRole("button", { name: /Historial/ }).click();
    assert.equal(await page.locator(".order-board tbody tr").count(), 3);
    await context.request.post(origin + "/api/login", { data: { role: "admin", pin: "1234" } });
    await page.reload();
    await page.locator(".profile-avatar").filter({ hasText: "AD" }).waitFor({ state: "attached" });
    await page.goto(origin + "/#inventario");
    await page.getByRole("button", { name: "Sólo bajo mínimo" }).click();
    await page.locator("#stock-empty").waitFor();
    await page.getByRole("button", { name: "Sólo bajo mínimo" }).click();
    await page.locator("#inventory-search").fill("naranja");
    assert.equal(await page.locator("[data-ingredient-name]:visible").count(), 1);
    await page.locator('[data-action="waste"]').first().click();
    await page.locator('dialog select').selectOption("INS-10");
    assert.equal(await page.locator("dialog .quantity-unit").textContent(), "mililitros");
    await page.keyboard.press("Escape");
    await page.goto(origin + "/#cocina");
    await page.locator('[data-action="ticket-filter"][data-filter="Pendiente"]').click();
    assert.equal(await page.locator(".ticket:visible").count(), 1);
    await page.locator('[data-action="ticket-next"]').first().click();
    await page.locator('[data-action="ticket-filter"][data-filter="En preparación"]').click();
    assert.equal(await page.locator(".ticket:visible").count(), 1);
    assert.deepEqual(unexpected, []);
    console.log("Sin internet: ingreso y pedido en móvil. Servidor detenido: aviso, recuperación al recargar y borrador conservado. Reconexión: un solo pedido de Bs 28.");
  } finally {
    if (browser) await browser.close();
    if (app.listening) await stop();
    store.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
