// En la ventana exclusiva, con la jornada inicial restaurada:
// node scripts/verify-production.mjs https://el-valle-cba.vercel.app
// El pedido corto queda registrado. Al terminar, ejecutar npm run restaurar.
import assert from "node:assert/strict";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect as playwrightExpect } from "playwright/test";
import sharp from "sharp";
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
const evidence = new URL("../tmp/verificacion-cierre-produccion/", import.meta.url);
const photoDirectory = new URL("../web/src/operations/photos/", import.meta.url);
const catalogPhotos = {
  "PROD-01": "silpancho-clasico",
  "PROD-02": "silpancho-especial",
  "PROD-03": "trancapecho",
  "PROD-04": "jugo-naranja",
  "PROD-05": "soda-personal",
};
const expect = playwrightExpect.configure({ timeout: 14_000 });
const pins = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
const roles = Object.keys(pins);
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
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

async function capture(page, name, fullPage = false) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: evidencePath(`${name}.png`), fullPage, timeout: 12_000 });
}

async function openRole(role) {
  const context = await browser.newContext({
    viewport: desktop,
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

async function verifyCashMedia(page, viewport, name) {
  await page.setViewportSize(viewport);
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  const menu = page.getByRole("region", { name: "Carta", exact: true });
  const cards = menu.locator(".ops-product-image");
  const files = (await readdir(photoDirectory)).filter((file) => file.endsWith(".webp"));
  const expectedPhotos = Object.entries(catalogPhotos)
    .filter(([, file]) => files.includes(`${file}.webp`));
  assert.equal(files.length, expectedPhotos.length, "Hay archivos WebP sin producto en la prueba.");
  await expect(cards).toHaveCount(Object.keys(catalogPhotos).length);
  await expect(cards.locator("img.ops-product-photo")).toHaveCount(expectedPhotos.length);
  await expect(cards.locator(".ops-food-art")).toHaveCount(Object.keys(catalogPhotos).length - expectedPhotos.length);
  await expect(menu.locator("img:not(.ops-product-photo), picture, video, canvas, svg image")).toHaveCount(0);
  const photos = [];
  for (const [producto, basename] of expectedPhotos) {
    const button = menu.getByTestId(`add-${producto}`);
    const img = button.locator("img.ops-product-photo");
    await expect(img).toBeVisible();
    const dimensions = await img.evaluate(async (image) => {
      await image.decode();
      const media = image.getBoundingClientRect();
      const button = image.closest("button").getBoundingClientRect();
      return {
        archivo: new URL(image.currentSrc).pathname,
        anchoNatural: image.naturalWidth,
        altoNatural: image.naturalHeight,
        anchoPx: media.width,
        altoPx: media.height,
        anchoMarcoPx: button.width,
        altoMarcoPx: button.height,
        ajuste: getComputedStyle(image).objectFit,
      };
    });
    assert.ok(dimensions.archivo.split("/").at(-1).startsWith(basename), producto);
    assert.ok(dimensions.anchoNatural && dimensions.altoNatural, producto);
    assert.ok(Math.abs(dimensions.anchoMarcoPx - dimensions.anchoPx) <= 2, producto);
    assert.ok(Math.abs(dimensions.altoMarcoPx - dimensions.altoPx) <= 2, producto);
    assert.equal(dimensions.ajuste, "cover");
    const { size: bytes } = await stat(new URL(`${basename}.webp`, photoDirectory));
    assert.ok(bytes < 80_000, `${producto} pesa ${bytes} bytes.`);
    photos.push({ producto, bytes, ...dimensions });
  }
  const artwork = await cards.evaluateAll((media) => media.map((card) => ({
    producto: card.querySelector("[data-testid]").getAttribute("data-testid").replace("add-", ""),
    imagenDeFondo: [card, ...card.querySelectorAll("*")].some((element) =>
      [null, "::before", "::after"].some((pseudo) =>
        /(?:url|image-set)\(/.test(getComputedStyle(element, pseudo).backgroundImage),
      ),
    ),
  })));
  await capture(page, name);
  if (viewport === mobile) await capture(page, `${name}-carta-completa`, true);

  const measurements = [];
  for (const [index, item] of artwork.entries()) {
    assert.equal(item.imagenDeFondo, false, `${item.producto} tiene una imagen de fondo en ${name}`);
    if (photos.some(({ producto }) => producto === item.producto)) continue;
    const frame = await cards.nth(index).screenshot({ animations: "disabled", scale: "css", timeout: 12_000 });
    const { data, info: { width, height, channels } } = await sharp(frame)
      .removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const background = (3 * width + Math.floor(width / 2)) * channels;
    const rows = [];
    // Los márgenes de medición excluyen las esquinas y las fracciones del borde.
    for (let y = 3; y < height - 3; y++) {
      let painted = 0;
      for (let x = 6; x < width - 6; x++) {
        const offset = (y * width + x) * channels;
        const contrast = Math.max(
          Math.abs(data[offset] - data[background]),
          Math.abs(data[offset + 1] - data[background + 1]),
          Math.abs(data[offset + 2] - data[background + 2]),
        );
        if (contrast >= 8) painted++;
        if (painted >= 2) {
          rows.push(y);
          break;
        }
      }
    }
    const top = rows[0] ?? 0;
    const bottom = rows.at(-1) ?? -1;
    const paintedHeight = bottom - top + 1;
    measurements.push({
      ...item,
      altoMarcoPx: height,
      altoIlustracionPx: paintedHeight,
      alturaOcupadaPct: Math.round(1_000 * paintedHeight / height) / 10,
      tocaElBorde: rows[0] === 3 || bottom === height - 4,
    });
  }
  assert.deepEqual(artwork.map(({ producto }) => producto), Object.keys(catalogPhotos));
  for (const { producto, alturaOcupadaPct, tocaElBorde } of measurements) {
    await expect(menu.getByTestId(`add-${producto}`).locator("svg.ops-food-art")).toBeVisible();
    assert.equal(tocaElBorde, false, `${producto} toca el borde del marco en ${name}`);
    assert.ok(alturaOcupadaPct >= 70 && alturaOcupadaPct <= 80,
      `${producto} ocupa ${alturaOcupadaPct}% de la altura del marco en ${name}.`);
  }
  const credits = menu.locator("details.ops-photo-credits");
  const summary = credits.locator("summary");
  await summary.focus();
  await summary.press("Enter");
  await expect(credits.locator("[data-photo-credit]")).toHaveCount(photos.length);
  for (const photo of photos) {
    const row = credits.locator(`[data-photo-credit="${photo.producto}"]`);
    await expect(row).toBeVisible();
    await expect(row.getByRole("link")).toHaveCount(2);
    photo.creditos = await row.getByRole("link").evaluateAll((links) => links.map((link) => ({
      texto: link.textContent.trim(),
      url: link.href,
    })));
    const [original, license] = photo.creditos;
    assert.match(original.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(license.url, /^https:\/\/creativecommons\.org\/licenses\/by-sa\/(?:3\.0|4\.0)\/$/);
    assert.match(license.texto, /^CC BY-SA /);
  }
  await capture(page, `${name}-creditos`, true);
  await summary.press("Enter");
  report.catalogoCaja ??= {};
  report.catalogoCaja[`${viewport.width}x${viewport.height}`] = { fotos: photos, ilustraciones: measurements };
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
  const table = cash.getByTestId("table-3");
  await expect(table).toHaveAttribute("data-table-status", "delivery");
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

  const ready = cash.getByTestId("cash-ready-alert");
  await expect(ready.getByRole("alert")).toContainText(`Pedido #${id} · Mesa 3`);
  await capture(cash, "08-caja-listo-para-entregar");
  const [delivery] = await Promise.all([
    cash.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/entregar")),
    ready.getByRole("button", { name: "Aceptar y entregar", exact: true }).click(),
  ]);
  assert.equal(delivery.status(), 200, "Caja registró la entrega desde el aviso");
  await expect(ready).toHaveCount(0);
  await expect(cash.locator(".ops-feedback")).toHaveText(`Pedido entregado #${id}`);
  await expect(table).toHaveAttribute("data-table-status", "payment");
  await expect(command).toContainText("Entregado · Por cobrar");
  const delivered = await state(api);
  assert.equal(delivered.orders.find((item) => item.id === id).paid, false);
  assert.equal(delivered.summary.collected, before.summary.collected);

  const collections = cash.getByTestId("cash-collections");
  await expect(collections).toHaveText("Por cobrar 1 mesa");
  await collections.click();
  await expect(active.getByRole("button", { name: "Por cobrar 1", pressed: true })).toBeVisible();
  const pending = active.locator(".ops-order-row");
  await expect(pending).toHaveCount(1);
  await expect(pending).toContainText(`#${id}`);
  await expect(pending).toContainText("Mesa 3");
  await expect(pending.getByText("Entregado", { exact: true })).toBeVisible();
  await capture(cash, "09-caja-mesa-por-cobrar");
  await pending.getByRole("button", { name: "Cobrar", exact: true }).click();
  const payment = cash.getByRole("dialog", { name: `Cobrar #${id}`, exact: true });
  await payment.getByLabel("Método de pago").selectOption("qr");
  const [receipt] = await Promise.all([
    cash.waitForResponse((reply) => isPost(reply, "/rest/v1/rpc/cobrar")),
    payment.getByRole("button", { name: "Registrar cobro", exact: true }).click(),
  ]);
  assert.equal(receipt.status(), 200, "Caja registró el cobro del pedido entregado");
  await expect(payment).toBeHidden();
  await expect(pending).toHaveCount(0);
  await active.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(collections).toHaveText("Por cobrar 0 mesas");
  await expect(table).not.toHaveAttribute("data-table-status", /.+/);
  await expect(command).toHaveCount(0);
  const paid = await state(api);
  const paidOrder = paid.orders.find((item) => item.id === id);
  assert.deepEqual([paidOrder.status, paidOrder.paid, paidOrder.paymentMethod], ["Entregado", true, "qr"]);
  assert.equal(paid.summary.collected - before.summary.collected, 36);
  assert.equal(paid.summary.sales, after.summary.sales);
  assert.deepEqual(snapshotBalances(paid), snapshotBalances(after));
  report.pedidoDesdeCaja.entrega = { desdeAviso: true, http: delivery.status() };
  report.pedidoDesdeCaja.cobro = { mesasPendientes: [1, 0], metodo: "qr", montoBs: 36, http: receipt.status() };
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
    const expectedPhotos = report.catalogoCaja["1440x900"].fotos.length;
    const photos = cash.locator("img.ops-product-photo");
    await expect(photos).toHaveCount(expectedPhotos);
    await photos.evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    report.recargaSinConexion = {
      cacheServiceWorker: true, http: response.status(), puesto: "caja", fotosDecodificadas: expectedPhotos,
    };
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
  progress("Carta privada de Caja a 1440×900 y 390×844");
  await verifyCashMedia(cash, desktop, "10-caja-escritorio");
  await verifyCashMedia(cash, mobile, "11-caja-movil");
  await cash.setViewportSize(desktop);
  await cash.evaluate(() => window.scrollTo(0, 0));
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
