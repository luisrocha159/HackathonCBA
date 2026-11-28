// npm run build && npm run test:ui. La base SQLite sólo vive durante esta prueba.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium, expect } from "playwright/test";
import { createApp } from "../server/http.js";
import { createStore } from "../server/store.js";

const evidence = fileURLToPath(
  new URL("../docs/evidence/ui-v2/", import.meta.url),
);
const viewports = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const problems = [],
  screenshots = [],
  times = [];
const eventVersions = new Map();
let offlineContext, origin;
const desktop = viewports[0];

async function launch() {
  const args = ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"];
  try {
    return await chromium.launch({ channel: "chrome", args });
  } catch (error) {
    if (!/distribution|executable|installed/i.test(error.message)) throw error;
    return chromium.launch({ args });
  }
}

async function station(browser) {
  const context = await browser.newContext({
    viewport: desktop,
    locale: "es-BO",
    timezoneId: "America/La_Paz",
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error("CSP " + event.effectiveDirective + " " + event.blockedURI);
    });
  });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin || ["data:", "blob:"].includes(url.protocol))
      return route.continue();
    problems.push("Recurso externo: " + url.href);
    return route.abort("blockedbyclient");
  });
  context.on("page", (page) => {
    page.setDefaultTimeout(10000);
    page.on("pageerror", (error) =>
      problems.push("Error de ejecución: " + error.message),
    );
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      if (
        context === offlineContext &&
        /net::ERR_(INTERNET_DISCONNECTED|FAILED|NETWORK_CHANGED)/.test(
          msg.text(),
        )
      )
        return;
      problems.push(page.url() + " · " + msg.text());
    });
  });
  const page = await context.newPage();
  await page.goto(origin);
  await page.locator("[data-role=caja]").waitFor();
  return page;
}

async function capture(page, name) {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo({ top: 0, behavior: "instant" });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    // ResizeObserver y la tipografía pueden necesitar otro fotograma al cambiar de estación.
    await page
      .waitForFunction(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
        undefined,
        { timeout: 1000 },
      )
      .catch(() => {});
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const size = viewport.width + "x" + viewport.height;
    if (width > viewport.width + 1)
      problems.push(`${name} a ${size}: ancho de página ${width}px`);
    const dir = path.join(evidence, size);
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, name + ".png");
    await page.screenshot({ path: file });
    screenshots.push(path.relative(evidence, file));
  }
  await page.setViewportSize(desktop);
}
async function login(page, role, pin, capturePin = false) {
  await page.locator('[data-role="' + role + '"]').click();
  if (capturePin) await capture(page, "02-pin");
  const dialog = page.getByRole("dialog");
  for (const digit of pin)
    await dialog.getByRole("button", { name: digit, exact: true }).click();
  await dialog.locator("[type=submit]").click();
  await page.locator(".workspace").waitFor();
}
async function view(page, id, title) {
  await page.goto(origin + "/#" + id);
  await page
    .locator("#work")
    .getByRole("heading", { name: title, exact: true })
    .first()
    .waitFor();
}

async function monitorEvents(page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  session.on("Network.eventSourceMessageReceived", (event) => {
    if (event.eventName === "change")
      eventVersions.set(page, Number(event.eventId));
  });
}
async function order(cash, cook, bar, { id, table, items, total }) {
  const start = performance.now();
  await cash.getByTestId(table ? "mode-mesa" : "mode-llevar").click();
  if (table) await cash.getByTestId("table-" + table).click();
  for (const [product, count] of items) {
    const add = cash.getByTestId("add-" + product);
    for (let i = 0; i < count; i++) await add.click();
  }
  await expect(cash.getByTestId("cart-total")).toHaveText(total);
  if (id === 101) await capture(cash, "03-caja");
  const commit = cash.waitForResponse(
    (r) =>
      r.request().method() === "POST" && r.url() === origin + "/api/orders",
  );
  const lastVersions = [cook, bar].map((p) => eventVersions.get(p) ?? -1);
  const sent = performance.now();
  await cash.getByTestId("confirm-order").click();
  const response = await commit;
  assert.equal(response.status(), 200);
  assert.equal((await response.json()).id, id);
  await Promise.all([
    cook.getByTestId("advance-Cocina-" + id).waitFor({ timeout: 2800 }),
    bar.getByTestId("advance-Barra-" + id).waitFor({ timeout: 2800 }),
  ]);
  for (const [index, page] of [cook, bar].entries()) {
    assert.ok(
      eventVersions.get(page) > lastVersions[index],
      "Las dos estaciones deben recibir el evento SSE de la venta.",
    );
  }
  const done = performance.now();
  if (id === 102)
    assert.ok(
      done - start < 10000,
      "El ingreso automatizado de #102 excedió 10 segundos",
    );
  times.push({
    order: id,
    arrivalMs: Math.round(done - sent),
    ...(id === 102 ? { entryMs: Math.round(done - start) } : {}),
  });
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 0,00");
}
async function advance(page, area, id, from, to) {
  const btn = page.getByTestId("advance-" + area + "-" + id);
  await expect(btn).toHaveText(from);
  await btn.click();
  if (to) await expect(btn).toHaveText(to);
  else await expect(btn).toHaveCount(0);
}
async function offlineDraft(cash) {
  await cash.getByTestId("cash-new").click();
  await cash.getByTestId("add-PROD-04").click();
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 10,00");
  await cash.waitForFunction(() => !!navigator.serviceWorker.controller);
  const context = cash.context();
  offlineContext = context;
  await context.setOffline(true);
  try {
    await cash.locator(".network").waitFor();
    await cash.reload({ waitUntil: "domcontentloaded" });
    await expect(cash.locator("#offline-draft")).toContainText(/1 unidad\b/);
    await capture(cash, "18-recuperacion");
  } finally {
    await context.setOffline(false);
  }
  await cash.locator("#retry").click();
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 10,00");
  offlineContext = undefined;
}

async function run() {
  await access(new URL("../web/dist/index.html", import.meta.url));
  const store = createStore(),
    app = createApp({ store });
  let browser;
  try {
    app.listen(0, "127.0.0.1");
    await once(app, "listening");
    origin = "http://127.0.0.1:" + app.address().port;
    browser = await launch();
    const admin = await station(browser);
    await capture(admin, "01-ingreso");
    await admin.getByRole("button", { name: "EN", exact: true }).click();
    await expect(admin.locator("html")).toHaveAttribute("lang", "en");
    await admin.getByRole("button", { name: "ES", exact: true }).click();
    await login(admin, "admin", "1234", true);
    await view(admin, "command", "Centro de mando");
    const checks = admin.locator(".scenario-strip [data-met=true]");
    await expect(checks).toHaveCount(0);
    await admin.getByTestId("command-price").click();
    await expect(admin.getByTestId("command-price")).toBeDisabled();
    const [cash, cook, bar] = await Promise.all([
      station(browser),
      station(browser),
      station(browser),
    ]);
    await Promise.all([monitorEvents(cook), monitorEvents(bar)]);
    await Promise.all([
      login(cash, "caja", "1111"),
      login(cook, "cocina", "2222"),
      login(bar, "barra", "3333"),
    ]);
    for (const page of [cash, cook, bar]) {
      await expect(page.locator("[data-nav=inventory]")).toHaveCount(0);
    }
    for (const form of [
      {
        id: 101,
        table: 3,
        items: [
          ["PROD-01", 6],
          ["PROD-04", 4],
        ],
        total: "Bs 208,00",
      },
      {
        id: 102,
        items: [
          ["PROD-01", 4],
          ["PROD-03", 4],
          ["PROD-05", 2],
        ],
        total: "Bs 216,00",
      },
      {
        id: 103,
        table: 1,
        items: [
          ["PROD-03", 2],
          ["PROD-04", 2],
          ["PROD-05", 2],
        ],
        total: "Bs 80,00",
      },
    ])
      await order(cash, cook, bar, form);
    await expect(checks).toHaveCount(4);
    assert.deepEqual(await checks.locator("b").allTextContents(), [
      "440 g",
      "500 g",
      "92",
      "Bs 504,00",
    ]);
    await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 504,00");

    // Un pedido por columna hace visible el flujo completo antes de terminar las seis comandas.
    for (const [page, area] of [
      [cook, "Cocina"],
      [bar, "Barra"],
    ]) {
      await advance(page, area, 102, "Comenzar", "Marcar listo");
      await advance(page, area, 103, "Comenzar", "Marcar listo");
      await advance(page, area, 103, "Marcar listo");
    }
    await capture(cook, "04-cocina");
    await capture(bar, "05-barra");
    await capture(admin, "06-centro-de-mando");
    await cash.getByTestId("cash-active").click();
    await expect(cash.locator(".ops-order-row")).toHaveCount(3);
    await capture(cash, "07-pedidos-activos");
    await view(admin, "panel", "Panel de la jornada");
    await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 504,00");
    await capture(admin, "08-panel");
    await view(admin, "inventory", "Inventario");
    for (const [id, balance] of [
      ["01", "440 g"],
      ["11", "500 g"],
      ["12", /^44 unid/],
      ["13", /^92 unid/],
    ]) {
      await expect(
        admin
          .getByTestId("stock-INS-" + id)
          .locator("td")
          .first(),
      ).toHaveText(balance);
    }
    await capture(admin, "09-inventario");
    for (const [label, name] of [
      ["Movimientos", "10-movimientos"],
      ["Mermas", "11-mermas"],
    ]) {
      await admin
        .locator(".adm-tabs")
        .getByRole("button", { name: label })
        .click();
      await capture(admin, name);
    }
    await view(admin, "costs", "Costos y márgenes");
    for (const [dish, cost, margin] of [
      ["Clásico", "12,52", "55,3"],
      ["Especial", "17,00", "51,4"],
      ["Trancapecho", "10,43", "52,6"],
    ]) {
      const row = admin.getByRole("row").filter({ hasText: dish }).first();
      await expect(row).toContainText("Bs " + cost);
      await expect(row).toContainText(margin);
    }
    await capture(admin, "12-costos");
    await view(admin, "intelligence", "Inteligencia");
    await admin.getByRole("button", { name: "Generar propuesta" }).click();
    await admin.getByRole("button", { name: "Aprobar", exact: true }).waitFor();
    await capture(admin, "13-inteligencia");
    await admin.getByRole("button", { name: "Aprobar", exact: true }).click();
    const approval = admin.getByRole("dialog");
    await approval
      .locator("[name=reason]")
      .fill("Cantidades verificadas para la jornada del restaurante.");
    await approval.locator("[type=submit]").click();
    await expect(approval).toHaveCount(0);
    await view(admin, "inventory", "Inventario");
    await admin
      .locator(".adm-tabs")
      .getByRole("button", { name: /Compras/ })
      .click();
    await admin.getByRole("button", { name: "Confirmar recepción" }).waitFor();
    await capture(admin, "14-compras");
    await view(admin, "demo", "Demo del jurado");
    await capture(admin, "15-demo");
    await admin.goto(origin + "/presentation.html");
    await admin.locator("#slide-1").waitFor();
    await capture(admin, "16-presentacion");
    await admin.goto(origin + "/reference.html");
    await expect(admin.locator("#tables details")).toHaveCount(7);
    await capture(admin, "17-referencia");

    for (const [page, area] of [
      [cook, "Cocina"],
      [bar, "Barra"],
    ]) {
      await advance(page, area, 101, "Comenzar", "Marcar listo");
      await advance(page, area, 101, "Marcar listo");
      await advance(page, area, 102, "Marcar listo");
    }
    for (const id of [101, 102, 103]) {
      const row = cash
        .locator(".ops-order-row")
        .filter({
          has: cash.getByRole("heading", { name: "#" + id, exact: true }),
        });
      await expect(row.locator("[data-status=Listo]")).toHaveCount(2);
      await row.getByRole("button", { name: "Cobrar" }).click();
      const payment = cash.getByRole("dialog");
      await payment.locator("select").selectOption("qr");
      await payment.locator("[type=submit]").click();
      await row.getByRole("button", { name: "Entregar" }).click();
      await expect(row).toHaveCount(0);
    }
    await expect(cash.locator(".ops-orders-tools")).toContainText("Bs 504,00");
    await offlineDraft(cash);
    assert.deepEqual(problems, []);
    const report = {
      browser: browser.version(),
      orders: times,
      sales: 504,
      collected: 504,
      stock: { meat: 440, orange: 500, soda: 44, containers: 92 },
      costs: [12.52, 17, 10.43],
      margins: [55.3, 51.4, 52.6],
      checks: [
        "4 perfiles independientes",
        "ES/EN",
        "SSE sin recargas",
        "6 comandas listas",
        "3 cobros QR y entregas",
        "propuesta aprobada",
        "recuperación del borrador",
        "sin recursos externos ni errores de consola/CSP",
        "sin desbordamiento horizontal",
      ],
      screenshots,
    };
    await writeFile(
      path.join(evidence, "resultado.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(
      "Escenario oficial verificado por UI.",
      JSON.stringify(times),
      screenshots.length + " capturas.",
    );
  } finally {
    if (problems.length) console.error(problems);
    await browser?.close();
    if (app.listening)
      await new Promise((resolve) => {
        app.close(resolve);
        app.closeAllConnections();
      });
    store.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
