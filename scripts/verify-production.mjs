// En la ventana exclusiva, con la jornada inicial restaurada:
// node scripts/verify-production.mjs https://el-valle-cba.vercel.app
// El pedido corto y la orden de compra quedan registrados. Al terminar, ejecutar npm run restaurar.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect as playwrightExpect } from "playwright/test";
import {
  localPlan,
  planFailure,
  renderFacts,
} from "../supabase/functions/copiloto/contract.ts";
import { copilotCopy } from "../web/src/i18n/copilot.ts";
import { state, station } from "./test-client.mjs";
import { verifyDeliverables } from "./verify-deliverables.mjs";

const [origin] = process.argv.slice(2);
assert.equal(
  origin,
  "https://el-valle-cba.vercel.app",
  "Especifica el origen de producción confirmado.",
);
assert.equal(process.argv.length, 3, "La verificación admite únicamente el origen.");
const project = "https://mwubilvziwyuvlnpvred.supabase.co";
const evidence = new URL("../tmp/verificacion-ultima-produccion/", import.meta.url);
const expect = playwrightExpect.configure({ timeout: 14_000 });
const pins = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
const roles = Object.keys(pins);
const view = {
  admin: "#work h1",
  caja: '[data-testid="cash"]',
  cocina: '[data-testid="kds-Cocina"]',
  barra: '[data-testid="kds-Barra"]',
};
const ingredients = ["INS-01", "INS-11", "INS-12", "INS-13"];
const snapshotBalances = (snapshot) =>
  ingredients.map((id) => snapshot.ingredients.find((item) => item.id === id).stock);
const isPost = (response, path) =>
  response.url() === project + path && response.request().method() === "POST";
const nav = (page, id) => page.locator(`[data-nav="${id}"]`).click();
const evidencePath = (name) => fileURLToPath(new URL(name, evidence));
const reportPath = evidencePath("verificacion.json");
const report = {
  origen: origin,
  proyecto: new URL(project).hostname.split(".")[0],
  inicio: new Date().toISOString(),
  contextosPrivados: {},
  erroresCsp: [],
  erroresConsola: [],
  erroresPagina: [],
};
let browser, offlinePage;
let stage = "iniciar Chrome";

function progress(value) {
  stage = value;
  console.log(`[producción] ${value}`);
}

function diagnostic(value) {
  return String(value).replace(/([a-z]+:\/\/[^\s?#]+)\?[^\s]*/gi, "$1");
}

async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: evidencePath(`${name}.png`), timeout: 12_000 });
}

async function openRole(role) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    timezoneId: "America/La_Paz",
    locale: "es-BO",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(16_000);
  await page.exposeFunction("recordPolicyViolation", (directive) => {
    report.erroresCsp.push({ puesto: role, directiva: directive });
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) =>
      window.recordPolicyViolation(event.effectiveDirective),
    );
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = diagnostic(message.text());
    if (/content security policy|violates.*directive/i.test(text)) {
      report.erroresCsp.push({ puesto: role, consola: text });
    } else if (
      page !== offlinePage ||
      !/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|network error|Failed to fetch|ERR_FAILED|WebSocket is closed|connection (?:failed|interrupted)/i.test(text)
    ) {
      report.erroresConsola.push({ puesto: role, mensaje: text });
    }
  });
  page.on("pageerror", (error) => {
    report.erroresPagina.push({ puesto: role, mensaje: diagnostic(error.message) });
  });

  const document = await page.goto(origin);
  assert.equal(document.status(), 200, `Acceso público de ${role}`);
  assert.equal(new URL(page.url()).origin, origin);
  assert.match(
    (await document.headerValue("content-security-policy")) ?? "",
    /script-src 'self'/,
  );
  const roleButton = page.locator(`[data-role="${role}"]`);
  await expect(roleButton).toBeVisible();
  if (role === "admin") await capture(page, "01-acceso-publico");
  await roleButton.click();
  const dialog = page.getByRole("dialog");
  for (const digit of pins[role]) {
    await dialog.getByRole("button", { name: digit, exact: true }).click();
  }
  const [response] = await Promise.all([
    page.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/obtener_estado")),
    dialog.getByRole("button", { name: "Ingresar", exact: true }).click(),
  ]);
  assert.equal(response.status(), 200, `Estado de ${role}`);
  assert.equal((await response.json()).role, role);
  await expect(page.locator(view[role]).first()).toBeVisible();
  await expect(page.locator(".user-badge")).toHaveText(role.slice(0, 2).toUpperCase());
  if (role !== "admin") await expect(page.locator("[data-nav]")).toHaveCount(1);

  const languages = page.getByRole("group", { name: "Idioma", exact: true });
  await expect(languages.getByRole("button", { name: "ES", pressed: true })).toBeVisible();
  await languages.getByRole("button", { name: "EN", exact: true }).click();
  const english = page.getByRole("group", { name: "Language", exact: true });
  await expect(english.getByRole("button", { name: "EN", pressed: true })).toBeVisible();
  await english.getByRole("button", { name: "ES", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  report.contextosPrivados[role] = { http: document.status(), idiomas: ["ES", "EN"] };
  return page;
}

async function verifyPwa() {
  // Chrome evalúa la instalabilidad en un perfil normal nuevo.
  const context = await chromium.launchPersistentContext("", { channel: "chrome" });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(origin);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const worker = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return {
        alcance: registration.scope,
        estado: registration.active?.state,
        script: navigator.serviceWorker.controller?.scriptURL,
      };
    });
    assert.deepEqual(worker, {
      alcance: origin + "/",
      estado: "activated",
      script: origin + "/sw.js",
    });
    const session = await context.newCDPSession(page);
    const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
    assert.deepEqual(installabilityErrors, []);
    const manifest = await session.send("Page.getAppManifest");
    assert.deepEqual(manifest.errors, []);
    const definition = JSON.parse(manifest.data);
    assert.equal(definition.display, "standalone");
    for (const size of ["192x192", "512x512"]) {
      assert.ok(definition.icons.some((icon) => icon.sizes === size));
    }
    report.pwa = { ...worker, instalabilidadChromium: installabilityErrors, manifiesto: manifest.url };
  } finally {
    await context.close();
  }
}

function verifyInitialState(snapshot) {
  assert.equal(snapshot.businessDay, "2026-11-28");
  assert.equal(snapshot.summary.sales, 0, "Ejecuta npm run restaurar antes del ensayo.");
  assert.equal(snapshot.orders.filter((order) => !order.historical).length, 0);
  assert.equal(snapshot.tickets.length, 0);
  assert.equal(snapshot.purchases.length, 0);
  assert.equal(snapshot.recommendations.length, 0);
  assert.deepEqual(snapshotBalances(snapshot), [2500, 3500, 48, 100]);
  assert.equal(snapshot.ingredients.find((item) => item.id === "INS-01").unitCost, 0.048);
  const recent = snapshot.copilotUsage.filter(
    ({ createdAt }) => Date.parse(createdAt) > Date.now() - 3_600_000,
  );
  report.turnosEnLaUltimaHoraAntesDeConsulta = recent.length;
  assert.ok(recent.length < 20, "Chefcito agotó los 20 turnos permitidos en la última hora.");
}

async function manualOrder(admin, cash, cook, bar, api, before) {
  await nav(admin, "command");
  await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 0,00");
  await cash.getByTestId("mode-mesa").click();
  await cash.getByTestId("table-3").click();
  await cash.getByTestId("add-PROD-01").click();
  await cash.getByTestId("add-PROD-05").click();
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 36,00");
  const [response] = await Promise.all([
    cash.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/crear_pedido")),
    cash.getByTestId("confirm-order").click(),
  ]);
  assert.equal(response.status(), 200, "Caja pudo guardar el pedido");
  const { id } = await response.json();
  assert.equal(id, 101, "El pedido corto es el primero de la jornada inicial.");
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 0,00");
  await cash.getByTestId("cash-active").click();
  const active = cash.getByRole("dialog");
  await expect(active.locator(".ops-order-row")).toContainText(`#${id}`);
  await capture(cash, "02-caja");
  await cash.keyboard.press("Escape");
  await expect(active).toBeHidden();

  const command = admin.locator(".cmd-order").filter({ hasText: `#${id}` });
  await expect(command.getByRole("heading")).toContainText(`#${id}`);
  await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 36,00");
  for (const [area, page] of [["Cocina", cook], ["Barra", bar]]) {
    const ticket = page.getByTestId(`ticket-${area}-${id}`);
    await expect(ticket).toContainText(`#${id}`);
    await expect(command.getByTestId(`ticket-${area}-${id}`)).toContainText("Pendiente");
    const next = ticket.getByTestId(`advance-${area}-${id}`);
    await next.click();
    await expect(next).toHaveText("Marcar listo");
    await capture(page, area === "Cocina" ? "03-cocina" : "04-barra");
    await next.click();
    await expect(ticket.getByText("Listo", { exact: true })).toBeVisible();
    await expect(command.getByTestId(`ticket-${area}-${id}`)).toContainText("Listo");
  }
  await expect(command).toContainText("Lista para entregar");
  await capture(admin, "05-centro-de-mando");
  const after = await state(api);
  assert.equal(after.summary.sales - before.summary.sales, 36);
  const consumed = snapshotBalances(before).map((stock, index) => stock - snapshotBalances(after)[index]);
  assert.deepEqual(consumed, [140, 0, 1, 0]);
  const order = after.orders.find((item) => item.id === id);
  assert.deepEqual([order.mode, order.table, order.total, order.status], ["mesa", 3, 36, "Listo"]);
  const items = Object.fromEntries(order.items.map((item) => [item.productId, item.quantity]));
  assert.deepEqual(items, { "PROD-01": 1, "PROD-05": 1 });
  const tickets = Object.fromEntries(
    after.tickets.filter((ticket) => ticket.orderId === id).map((ticket) => [ticket.area, ticket.status]),
  );
  assert.deepEqual(tickets, { Cocina: "Listo", Barra: "Listo" });
  report.pedidoDesdeCaja = {
    numero: id,
    mesa: order.table,
    ventaBs: order.total,
    productos: items,
    consumo: Object.fromEntries(ingredients.map((key, index) => [key, consumed[index]])),
    comandas: tickets,
  };
  return { id, items };
}

async function askChefcito(page, { id, items }) {
  await nav(page, "intelligence");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  const panel = page.getByTestId("copilot");
  await expect(panel.getByRole("heading")).toHaveText(copilotCopy.en.title);
  const question = `What items were sold in order #${id}?`;
  await panel.getByTestId("copilot-question").fill(question);
  const ask = panel.getByTestId("copilot-ask");
  const summary = panel.getByTestId("copilot-summary");
  const mode = panel.getByTestId("copilot-mode");
  const post = (response) => isPost(response, "/functions/v1/copiloto");
  const started = performance.now();
  const [response] = await Promise.all([
    page.waitForResponse(post, { timeout: 24_000 }),
    ask.click(),
  ]);
  await expect(ask).toBeEnabled({ timeout: 24_000 });
  const request = response.request();
  const cors = await response.headerValue("access-control-allow-origin");
  assert.equal(await request.headerValue("origin"), origin);
  assert.equal(cors, origin);
  const body = await response.json();
  report.chefcito = {
    pregunta: question,
    http: response.status(),
    origenPermitido: cors,
    modelo: body.model,
    modoEdge: body.mode,
    causa: body.reason ?? body.error,
    latenciaMs: Math.round(performance.now() - started),
    textoVisible: await summary.innerText(),
    modoVisible: await mode.innerText(),
    intentos: body.attempts?.map(({ model, reason, cost }) => ({ model, reason, cost })),
  };
  await capture(page, "06-chefcito");
  assert.equal(response.status(), 200, `Chefcito respondió con ${body.error ?? "un error"}`);
  const { facts } = request.postDataJSON();
  const itemFacts = facts.filter((fact) => fact.key.startsWith(`PED-${id}.PROD-`));
  assert.deepEqual(
    Object.fromEntries(itemFacts.map(({ key, value }) => [key.split(".")[1], value])),
    items,
  );
  const verified = body.mode === "llm";
  assert.ok(verified || body.mode === "local");
  await expect(mode).toHaveText(verified ? copilotCopy.en.verified : copilotCopy.en.local);
  const plan = verified ? body.plan : localPlan("en", question, facts);
  if (verified) {
    assert.equal(body.reason, "verified");
    assert.equal(planFailure(plan, facts, question), null);
  } else {
    await expect(panel.getByRole("status")).toHaveText(
      copilotCopy.en.reasons[body.reason] ?? copilotCopy.en.reasons.unavailable,
    );
  }
  const references = itemFacts.map(({ id: reference }) => `[[${reference}]]`);
  assert.ok(references.every((reference) => plan.summary.includes(reference)));
  await expect(summary).toHaveText(renderFacts(plan.summary, facts, "en"));
  await expect(summary).toContainText(/silpancho/i);
  await expect(summary).toContainText(/soda|soft drink/i);
  report.chefcito.hechosDelPedido = itemFacts.map(({ key, value }) => ({ key, value }));
  report.chefcito.cifrasComprobadas = true;
}

async function verifyPurchase(page, api) {
  await page.getByRole("button", { name: "ES", exact: true }).click();
  const before = await state(api);
  const card = page.getByTestId("ai-card-purchases");
  await card.getByTestId("ai-generate-purchases").click();
  const [saved] = await Promise.all([
    page.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/guardar_recomendacion")),
    card.getByTestId("ai-save-purchases").click(),
  ]);
  const proposal = await saved.json();
  assert.equal(saved.status(), 200, proposal.message ?? "Plan pudo guardar la propuesta de compra");
  assert.ok(Number.isInteger(proposal.id));
  const suggested = Object.fromEntries(
    proposal.items
      .filter((item) => item.recommended > 0)
      .map((item) => [item.id, item.recommended]),
  );
  assert.ok(Object.keys(suggested).length > 0, "La propuesta contiene insumos para comprar");

  await card.getByTestId("ai-approve-purchases").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(`Propuesta #${proposal.id}`);
  const reason = "Verificación de la aprobación de compras.";
  await dialog.getByLabel("Motivo", { exact: true }).fill(reason);
  const [approved] = await Promise.all([
    page.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/revisar_recomendacion")),
    dialog.getByRole("button", { name: "Aprobar y crear orden", exact: true }).click(),
  ]);
  const approval = await approved.json();
  assert.equal(approved.status(), 200, approval.message ?? "Plan pudo aprobar la propuesta de compra");
  assert.equal(approval.id, proposal.id);
  const purchaseId = approval.purchase?.id;
  assert.ok(Number.isInteger(purchaseId), "La aprobación devolvió el número de orden");

  const confirmation = page.getByTestId("ai-action-confirmation");
  await expect(dialog).toBeHidden();
  await expect(confirmation).toHaveAttribute("role", "status");
  await expect(confirmation).toContainText("Orden de compra creada");
  const link = confirmation.getByRole("link");
  await expect(link).toHaveAttribute("href", "#inventory/purchases");
  await confirmation.scrollIntoViewIfNeeded();
  await capture(page, "08-compra-aprobada");
  await link.click();
  await expect(page).toHaveURL(origin + "/#inventory/purchases");
  const order = page.locator(".inventory-purchase").filter({
    has: page.getByRole("heading", { name: `Orden #${purchaseId}`, exact: true }),
  });
  await expect(order).toContainText(`Propuesta #${proposal.id}`);
  await expect(order.locator('[aria-current="step"]')).toHaveText("Pendiente");
  await order.scrollIntoViewIfNeeded();
  await capture(page, "09-compra-pendiente-en-inventario");

  const after = await state(api);
  assert.equal(after.purchases.length, before.purchases.length + 1);
  const purchase = after.purchases.find((item) => item.id === purchaseId);
  assert.ok(purchase, "La orden aparece en el estado de Administración");
  assert.deepEqual(
    [purchase.status, purchase.sourceId, purchase.reason, purchase.receivedAt],
    ["Pendiente", proposal.id, reason, null],
  );
  assert.deepEqual(
    Object.fromEntries(purchase.items.map((item) => [item.ingredientId, item.quantity])),
    suggested,
  );
  const recommendation = after.recommendations.find((item) => item.id === proposal.id);
  assert.equal(recommendation?.status, "Aprobada");
  const stocks = (snapshot) => snapshot.ingredients.map((item) => [item.id, item.stock]);
  assert.deepEqual(stocks(after), stocks(before));
  report.compraDesdePlan = {
    propuesta: proposal.id,
    orden: purchaseId,
    estado: purchase.status,
    confirmacion: "Orden de compra creada",
    ruta: new URL(page.url()).hash,
    insumos: suggested,
  };
}

async function verifyRoutes(page) {
  await page.goto(origin + "/#demo");
  await expect(page).toHaveURL(origin + "/#panel");
  await expect(page.getByTestId("admin-sales")).toBeVisible();
  await expect(page.locator('[data-nav="demo"]')).toHaveCount(0);
  await nav(page, "costs");
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Network.enable");
    await session.send("Network.setBypassServiceWorker", { bypass: true });
    const app = await page.reload();
    assert.equal(app.status(), 200);
    assert.equal(app.fromServiceWorker(), false);
    await expect(page.getByTestId("cost-PROD-01")).toBeVisible();
    assert.equal(new URL(page.url()).hash, "#costs");
    const reference = await page.goto(origin + "/reference.html");
    assert.equal(reference.status(), 200);
    await expect(page.getByRole("heading").first()).toBeVisible();
    const reloaded = await page.reload();
    assert.equal(reloaded.status(), 200);
    assert.equal(reloaded.fromServiceWorker(), false);
    report.rutasInternas = { "/#demo": "/#panel", "/#costs": app.status(), "/reference.html": reloaded.status() };
  } finally {
    await session.detach();
  }
}

async function verifyOffline(cash) {
  await cash.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  offlinePage = cash;
  await cash.context().setOffline(true);
  try {
    const response = await cash.reload({ waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), true);
    await expect(cash.getByTestId("offline-notice")).toContainText(/\d{2}:\d{2}/);
    await expect(cash.getByTestId("add-PROD-01")).toBeVisible();
    await expect(cash.locator(".user-badge")).toHaveText("CA");
    report.recargaSinConexion = { cacheServiceWorker: true, http: response.status(), puesto: "caja" };
    await capture(cash, "07-recarga-sin-conexion");
  } finally {
    await cash.context().setOffline(false);
    offlinePage = undefined;
  }
}

await mkdir(evidence, { recursive: true });
try {
  browser = await chromium.launch({ channel: "chrome" });
  report.navegador = "Google Chrome " + browser.version();
  progress("acceso, permisos e idiomas de los cuatro puestos");
  const [admin, cash, cook, bar] = await Promise.all(roles.map(openRole));
  progress("instalabilidad y entregables con service worker activo");
  await verifyPwa();
  report.entregables = await verifyDeliverables(browser, origin);
  progress("estado inicial y cupo de Chefcito");
  const api = await station("admin");
  const before = await state(api);
  verifyInitialState(before);
  progress("pedido corto de Caja a Cocina, Barra y Centro de mando");
  const order = await manualOrder(admin, cash, cook, bar, api, before);
  progress("respuesta de Chefcito desde el dominio público");
  await askChefcito(admin, order);
  progress("aprobación desde Plan y orden pendiente en Inventario");
  await verifyPurchase(admin, api);
  progress("rutas directas y recarga de Caja sin conexión");
  await verifyRoutes(admin);
  await verifyOffline(cash);
  progress("consola y política de seguridad");
  assert.deepEqual(report.erroresCsp, []);
  assert.deepEqual(report.erroresPagina, []);
  assert.deepEqual(report.erroresConsola, []);
} catch (error) {
  report.fallo = { etapa: stage, mensaje: diagnostic(error.message) };
  throw error;
} finally {
  try {
    await browser?.close();
  } finally {
    report.fin = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n");
    console.log("Informe de verificación en", reportPath);
  }
}
console.log("Producción comprobada. Ejecuta npm run restaurar para dejar la jornada inicial.");
