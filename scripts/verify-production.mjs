// Uso en la ventana exclusiva de la demo compartida:
// node scripts/verify-production.mjs https://el-valle-cba.vercel.app --pitch-en-vivo
// Sin la opción se reproduce la grabación histórica de la fase 5.
// Requiere Chrome, ffmpeg, ffprobe, los PIN públicos y un turno real del copiloto.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "playwright/test";
import { reset, state, station } from "./test-client.mjs";
import { verifyDeliverables } from "./verify-deliverables.mjs";
import { pitchRecorder } from "./pitch-video.mjs";

const origin = process.argv[2];
assert.equal(
  origin,
  "https://el-valle-cba.vercel.app",
  "Especifica el origen de producción confirmado.",
);
const live = process.argv.includes("--pitch-en-vivo");
const evidence = new URL(
  live ? "../docs/evidence/fase6/produccion/" : "../docs/evidence/produccion/",
  import.meta.url,
);
await mkdir(evidence, { recursive: true });
const evidencePath = (name) => fileURLToPath(new URL(name, evidence));
const report = {
  origen: origin,
  inicio: new Date().toISOString(),
  roles: [],
  erroresCsp: [],
  erroresPagina: [],
};
const pin = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
const nav = (page, id) => page.locator('[data-nav="' + id + '"]').click();
const capture = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: evidencePath(name + ".png") });
};
const ticket = (page, area) => page.getByTestId("advance-" + area + "-101");
const supplies = ["INS-01", "INS-11", "INS-12", "INS-13"];
const balances = (s) =>
  supplies.map((id) => s.ingredients.find((i) => i.id === id).stock);
const reportPath = evidencePath("verificacion.json");
const save = () =>
  writeFile(reportPath, JSON.stringify(report, null, 2) + "\n");
async function centered(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: "center" }));
}

const browser = await chromium.launch({ channel: "chrome" });
const recorder = live ? null : await pitchRecorder();
let api,
  restoreNeeded = false,
  pitchFinished = false;
report.navegador = "Google Chrome " + browser.version();

async function openRole(role) {
  const context = await browser.newContext({
    viewport:
      live && role === "caja"
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
    isMobile: live && role === "caja",
    hasTouch: live && role === "caja",
    timezoneId: "America/La_Paz",
    locale: "es-BO",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.exposeFunction("recordPolicyViolation", (directive) => {
    report.erroresCsp.push(role + ": " + directive);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      window.recordPolicyViolation(e.effectiveDirective),
    );
  });
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /content security policy|violates.*directive/i.test(message.text())
    )
      report.erroresCsp.push(role + ": consola CSP");
  });
  page.on("pageerror", (error) =>
    report.erroresPagina.push(role + ": " + error.name),
  );
  const response = await page.goto(origin);
  assert.equal(response.status(), 200);
  assert.equal(
    new URL(page.url()).origin,
    origin,
    "El acceso público salió del dominio.",
  );
  assert.match(
    (await response.headerValue("content-security-policy")) ?? "",
    /script-src 'self'/,
  );
  if (role === "admin") {
    await page.locator('[data-role="admin"]').waitFor();
    await capture(page, "01-acceso-publico");
    report.ventanaPrivada = {
      http: response.status(),
      accesoSinSesionVercel: true,
    };
  }
  await page.locator('[data-role="' + role + '"]').click();
  const dialog = page.getByRole("dialog");
  for (const digit of pin[role])
    await dialog.getByRole("button", { name: digit, exact: true }).click();
  await dialog.locator("[type=submit]").click();
  await page.locator("#work h1").first().waitFor();
  assert.equal(
    await page.locator(".user-badge").innerText(),
    role.slice(0, 2).toUpperCase(),
  );
  report.roles.push(role);
  return page;
}

async function pwa() {
  // Chrome desactiva la instalación en incógnito. Medirla en un perfil normal vacío.
  const profile = await mkdtemp(join(tmpdir(), "el-valle-instalacion-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chrome",
  });
  try {
    const page = await context.newPage();
    await page.goto(origin);
    await inspectPwa(page);
  } finally {
    await context.close();
  }
}

async function inspectPwa(page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const sw = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return {
      alcance: r.scope,
      activo: r.active?.state,
      script: r.active?.scriptURL,
    };
  });
  assert.equal(sw.alcance, origin + "/");
  assert.equal(sw.activo, "activated");
  const session = await page.context().newCDPSession(page);
  try {
    const { installabilityErrors } = await session.send(
      "Page.getInstallabilityErrors",
    );
    assert.deepEqual(installabilityErrors, []);
    const manifest = await session.send("Page.getAppManifest");
    assert.deepEqual(manifest.errors, []);
    const definition = JSON.parse(manifest.data);
    assert.equal(definition.display, "standalone");
    for (const size of ["192x192", "512x512"])
      assert.ok(definition.icons.some((i) => i.sizes === size));
    report.pwa = {
      ...sw,
      instalabilidadChromium: installabilityErrors,
      perfil: "normal nuevo",
      manifiesto: manifest.url,
      display: definition.display,
    };
  } finally {
    await session.detach();
  }
}

async function waitForQuota() {
  while (true) {
    const now = Date.now();
    const turns = (await state(api)).copilotUsage
      .map((turn) => Date.parse(turn.createdAt))
      .filter((timestamp) => timestamp > now - 3_600_000)
      .sort((a, b) => b - a);
    if (turns.length < 20) {
      report.turnosEnLaUltimaHoraAntesDeConsulta = turns.length;
      return;
    }
    const next = turns[19] + 3_602_000;
    console.log("Cupo del copiloto a partir de", new Date(next).toISOString());
    await sleep(Math.max(1000, Math.min(next - now, 60_000)));
  }
}

async function manualOrder(cash, cook, bar) {
  const before = await state(api);
  await cash.getByTestId("add-PROD-01").click();
  await cash.getByTestId("add-PROD-05").click();
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 36,00");
  await cash.getByTestId("confirm-order").click();
  await Promise.all([
    ticket(cook, "Cocina").waitFor(),
    ticket(bar, "Barra").waitFor(),
  ]);
  await cash.getByTestId("cash-active").click();
  await expect(cash.locator(".ops-order-row")).toContainText("#101");
  await capture(cash, "02-caja");
  const after = await state(api);
  assert.equal(after.summary.sales - before.summary.sales, 36);
  assert.equal(balances(before)[0] - balances(after)[0], 140);
  assert.equal(balances(before)[2] - balances(after)[2], 1);
  assert.deepEqual(after.tickets.map((t) => t.area).sort(), [
    "Barra",
    "Cocina",
  ]);
  report.pedidoDesdeCaja = {
    numero: 101,
    ventaBs: 36,
    carneConsumidaG: 140,
    sodasConsumidas: 1,
    areas: ["Cocina", "Barra"],
  };
}

async function liveOrder(admin, cash, cook, bar) {
  await nav(admin, "demo");
  await admin.getByTestId("demo-price").click();
  await expect(admin.getByTestId("demo-price")).toBeDisabled();
  await admin.getByTestId("demo-first-two").click();
  await expect(admin.getByTestId("demo-check-sales")).toContainText(
    "Bs 424,00",
  );
  const prepared = (await state(api)).orders
    .filter((o) => !o.historical)
    .sort((a, b) => a.id - b.id);
  assert.deepEqual(
    prepared.map((o) => [o.id, o.total]),
    [
      [101, 208],
      [102, 216],
    ],
  );
  await nav(admin, "command");
  await expect(admin.getByTestId("ticket-Cocina-103")).toHaveCount(0);
  await expect(admin.getByTestId("ticket-Barra-103")).toHaveCount(0);
  await cash.getByTestId("table-1").click();
  for (const id of ["PROD-03", "PROD-04", "PROD-05"]) {
    const add = cash.getByTestId("add-" + id);
    await add.tap();
    await add.tap();
  }
  await expect(cash.getByTestId("cart-total")).toHaveText("Bs 80,00");
  await capture(cash, "02-caja-movil");
  await cash.getByTestId("confirm-order").tap();
  for (const [area, page] of [
    ["Cocina", cook],
    ["Barra", bar],
  ]) {
    await expect(page.getByTestId("ticket-" + area + "-103")).toBeVisible();
    await expect(admin.getByTestId("ticket-" + area + "-103")).toBeVisible();
  }
  await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 504,00");
  await capture(admin, "03-centro-de-mando");
  const current = await state(api);
  const order = current.orders.find((o) => o.id === 103);
  assert.deepEqual(
    [order.mode, order.table, order.total, order.officialDemo],
    ["mesa", 1, 80, false],
  );
  assert.deepEqual(order.items.map((i) => [i.productId, i.quantity]).sort(), [
    ["PROD-03", 2],
    ["PROD-04", 2],
    ["PROD-05", 2],
  ]);
  await official(current);
  await nav(admin, "inventory");
  for (const [i, value] of ["440 g", "500 g", "44 unid", "92 unid"].entries())
    await expect(
      admin
        .getByTestId("stock-" + supplies[i])
        .locator("td")
        .first(),
    ).toContainText(value);
  await nav(admin, "costs");
  for (const [id, value] of [
    ["PROD-01", "55,3%"],
    ["PROD-02", "51,4%"],
    ["PROD-03", "52,6%"],
  ])
    await expect(admin.getByTestId("cost-" + id)).toContainText(value);
  await capture(admin, "04-margenes");
  report.pedidoEnVivo = {
    caja: cash.viewportSize(),
    pedidosPrecargados: prepared.map((o) => o.id),
    mesa: order.table,
    numero: order.id,
    importeBs: order.total,
    registradoEn: order.createdAt,
    productos: order.items.map(({ productId, quantity }) => ({
      productId,
      quantity,
    })),
    comandaVisibleEn: ["cocina", "barra", "Centro de mando"],
  };
}

async function official(s) {
  assert.deepEqual(balances(s), [440, 500, 44, 92]);
  assert.equal(s.summary.sales, 504);
  assert.equal(s.tickets.length, 6);
  assert.deepEqual(s.alerts.map((i) => i.id).sort(), ["INS-01", "INS-11"]);
  const meals = s.products.slice(0, 3);
  const money = meals.map((p) => p.cost);
  const margin = meals.map((p) => Number(p.margin.toFixed(1)));
  const delta = meals.map((p) => Number(p.marginDelta.toFixed(1)));
  assert.deepEqual(money, [12.52, 17, 10.43]);
  assert.deepEqual(margin, [55.3, 51.4, 52.6]);
  assert.deepEqual(delta, [-4, -4.6, -4]);
  assert.deepEqual(
    [meals[2].exactBaseCost, meals[2].exactCost],
    [9.545, 10.425],
  );
  report.escenarioOficial = {
    saldos: Object.fromEntries(supplies.map((id, i) => [id, balances(s)[i]])),
    ventasBs: s.summary.sales,
    costosBs: money,
    margenesPorcentaje: margin,
    caidasPp: delta,
    trancapechoExacto: [meals[2].exactBaseCost, meals[2].exactCost],
    comandas: s.tickets.length,
  };
}

async function ask(page) {
  const question = "What was sold at table 1 in order #103?";
  await page.getByRole("button", { name: "EN", exact: true }).click();
  const panel = page.getByTestId("copilot");
  await centered(panel);
  await page.getByTestId("copilot-question").fill(question);
  const responsePromise = page.waitForResponse(
    (r) =>
      r.url() ===
        "https://mwubilvziwyuvlnpvred.supabase.co/functions/v1/copiloto" &&
      r.request().method() === "POST",
    { timeout: 26000 },
  );
  const started = performance.now();
  await page.getByTestId("copilot-ask").click();
  const response = await responsePromise;
  const body = await response.json();
  const cors = await response.headerValue("access-control-allow-origin");
  await expect(page.getByTestId("copilot-ask")).toBeEnabled({ timeout: 24000 });
  const summary = await page.getByTestId("copilot-summary").innerText();
  const mode = await page.getByTestId("copilot-mode").innerText();
  const responseText = summary.toLowerCase();
  const productsNamed =
    /trancapecho/.test(responseText) &&
    /jugo|juice/.test(responseText) &&
    /soda|soft drink/.test(responseText);
  const requestFacts = response.request().postDataJSON().facts;
  const references = Array.from(
    (body.plan?.summary ?? "").matchAll(/\[\[(H\d+)\]\]/g),
    (m) => m[1],
  );
  const itemFacts = requestFacts.filter(
    (f) => f.key.startsWith("PED-103.") && references.includes(f.id),
  );
  report.copiloto = {
    pregunta: question,
    peticionesDesdeLaInterfaz: 1,
    http: response.status(),
    origenPermitido: cors,
    modelo: body.model,
    modo: body.mode,
    causa: body.reason,
    latenciaMs: Math.round(performance.now() - started),
    textoVisible: summary,
    intentos: body.attempts?.map(({ model, reason, cost }) => ({
      model,
      reason,
      cost,
    })),
    hechosDelPedido: itemFacts.map(({ key, value }) => ({ key, value })),
    cifrasVerificadas:
      mode.includes("Verified figures") &&
      body.mode === "llm" &&
      productsNamed &&
      ["PROD-03", "PROD-04", "PROD-05"].every((id) =>
        itemFacts.some((f) => f.key.includes(id) && f.value === 2),
      ),
  };
  assert.equal(cors, origin);
  await capture(page, "08-copiloto");
}

async function offline(cash) {
  await cash.getByTestId("cash-new").click();
  await cash.waitForFunction(() => !!navigator.serviceWorker.controller);
  await cash.context().setOffline(true);
  try {
    const response = await cash.reload({ waitUntil: "domcontentloaded" });
    await expect(cash.getByTestId("offline-notice")).toContainText(
      /\d{2}:\d{2}/,
    );
    await expect(cash.getByTestId("add-PROD-01")).toBeVisible();
    assert.equal(response.fromServiceWorker(), true);
    report.recargaSinConexion = {
      cacheServiceWorker: true,
      http: response.status(),
      puesto: "caja",
    };
    await capture(cash, "11-recarga-sin-conexion");
  } finally {
    await cash.context().setOffline(false);
  }
}

async function pitch(admin, cash, cook, bar) {
  const shoot = recorder.shot;
  const uiFigures = { origen: origin, filasCostos: [], saldos: [] };
  await nav(admin, "command");
  await shoot(
    admin,
    "El Valle  /  Centro de mando",
    "El proveedor sube la carne de Bs 48 a Bs 56 por kg. ¿Qué margen queda por plato?",
    18,
    async () => {
      await admin.waitForTimeout(1600);
      await admin.getByTestId("command-price").click();
      await expect(admin.getByTestId("command-price")).toBeDisabled();
      await admin.waitForTimeout(2000);
      await nav(admin, "costs");
      for (const [id, expected] of [
        ["PROD-01", ["Bs 12,52", "55,3%", "−4,0 pp"]],
        ["PROD-02", ["Bs 17,00", "51,4%", "−4,6 pp"]],
        ["PROD-03", ["Bs 10,43", "52,6%", "−4,0 pp"]],
      ]) {
        const row = admin.getByTestId("cost-" + id);
        for (const value of expected) await expect(row).toContainText(value);
        uiFigures.filasCostos.push({
          producto: id,
          fila: await row.innerText(),
        });
      }
      await centered(admin.getByTestId("cost-PROD-02"));
      await capture(admin, "03-costos-y-margenes");
    },
  );
  await shoot(
    admin,
    "Pedidos oficiales  /  12:15–12:25",
    "Dos mesas y un pedido para llevar. Cada plato consume su receta y cada plato para llevar, un envase.",
    20,
    async () => {
      await nav(admin, "demo");
      const load = admin.getByRole("button", {
        name: "Usar estados del paquete",
      });
      await centered(load);
      await admin.waitForTimeout(2200);
      await load.click();
      await expect(admin.getByTestId("demo-check-sales")).toHaveAttribute(
        "data-complete",
        "true",
      );
      await centered(admin.getByTestId("demo-check-sales"));
    },
  );
  await shoot(
    cash,
    "Caja  /  Tres pedidos",
    "Mesa 3 suma Bs 208,00, para llevar suma Bs 216,00 y mesa 1 suma Bs 80,00.",
    14,
    async () => {
      await cash.getByTestId("cash-active").click();
      await expect(cash.locator(".ops-order-row")).toHaveCount(3);
      await centered(cash.locator(".ops-order-row").nth(1));
      await capture(cash, "04-pedidos-oficiales");
    },
  );
  await official(await state(api));
  for (const [page, area, image] of [
    [cook, "Cocina", "05-cocina"],
    [bar, "Barra", "06-barra"],
  ]) {
    const caption =
      area === "Cocina"
        ? "Cocina recibe los platos de la mesa 3 y empieza a prepararlos."
        : "Barra recibe los jugos del mismo pedido. Cada puesto avanza su propia comanda.";
    await shoot(page, area + "  /  Mesa 3", caption, 10, async () => {
      const next = ticket(page, area);
      await centered(next);
      await page.waitForTimeout(1200);
      await next.click();
      await expect(next).toHaveText(/Marcar listo/);
      await centered(next);
      await capture(page, image);
    });
  }
  await shoot(
    admin,
    "Escenario oficial  /  Ventas e inventario",
    "Bs 504,00 en ventas. Quedan 440 g de carne, 500 g de naranja, 44 sodas y 92 envases.",
    19,
    async () => {
      await nav(admin, "command");
      await expect(
        admin.locator(".scenario-strip [data-met=true]"),
      ).toHaveCount(4);
      await expect(admin.getByTestId("admin-sales")).toHaveText("Bs 504,00");
      await capture(admin, "07-centro-de-mando");
      await admin.waitForTimeout(2200);
      await nav(admin, "inventory");
      for (const [i, value] of [
        "440 g",
        "500 g",
        "44 unid",
        "92 unid",
      ].entries()) {
        const row = admin.getByTestId("stock-" + supplies[i]);
        await expect(row.locator("td").first()).toContainText(value);
        uiFigures.saldos.push({
          insumo: supplies[i],
          saldo: await row.locator("td").first().innerText(),
        });
        await centered(row);
        await admin.waitForTimeout(800);
      }
      await admin.screenshot({
        path: evidencePath("07b-inventario.png"),
        fullPage: true,
      });
      await writeFile(
        evidencePath("cifras-en-pantalla.json"),
        JSON.stringify(
          {
            ...uiFigures,
            hora: new Date().toISOString(),
          },
          null,
          2,
        ) + "\n",
      );
    },
  );
  await nav(admin, "intelligence");
  await waitForQuota();
  await shoot(
    admin,
    "Copiloto  /  Mesa 1, pedido #103",
    "El copiloto cita los artículos del pedido. El navegador comprueba cada cifra antes de mostrarla.",
    29,
    async () => {
      try {
        await ask(admin);
      } catch (error) {
        report.copiloto = {
          ...report.copiloto,
          cifrasVerificadas: false,
          error: error.name,
        };
        await capture(admin, "08-copiloto");
      }
    },
  );
  await admin.getByRole("button", { name: "ES", exact: true }).click();
  await shoot(
    admin,
    "IA vs tradicional  /  Demanda y precios",
    "En el caso central de precios, la regla tradicional gana por Bs 6,67 de margen bruto proyectado.",
    28,
    async () => {
      await admin.getByTestId("ai-tab-comparison").click();
      const table = admin
        .getByRole("region", { name: "IA vs tradicional", exact: true })
        .getByRole("table");
      await centered(table.locator("tbody tr").nth(1));
      await admin.waitForTimeout(3500);
      const row = table.getByRole("row").filter({ hasText: "439,78" });
      await expect(row).toContainText("446,45");
      await centered(row);
      await capture(admin, "09-evaluacion");
    },
  );
  await shoot(
    admin,
    "Impacto  /  Supuestos y costos",
    "El impacto combina el caso y la simulación. El presupuesto mensual depende del volumen de consultas.",
    16,
    async () => {
      await admin.getByTestId("ai-tab-impact").click();
      await centered(admin.getByTestId("ai-impact-total"));
      await admin.waitForTimeout(3500);
      await admin.getByTestId("ai-tab-usage").click();
      await centered(admin.getByTestId("operating-cost").getByRole("table"));
      await capture(admin, "10-costo-operativo");
    },
  );
  await shoot(
    admin,
    "Administración  /  Revisión humana",
    "Administración revisa el cálculo y justifica la decisión antes de cambiar el precio de venta.",
    10,
    async () => {
      await admin.getByTestId("ai-tab-plan").click();
      await admin.getByTestId("ai-approve-prices").click();
      const dialog = admin.getByRole("dialog");
      await dialog
        .locator("[name=reason]")
        .fill("Revisé el margen y el tope de Bs 2 del escenario.");
      await admin.waitForTimeout(2000);
      await dialog.locator("[type=submit]").click();
      await expect(dialog).toHaveCount(0);
    },
  );
}

try {
  const admin = await openRole("admin");
  await pwa();
  // Sólo después de comprobar en una sesión privada la aplicación y su CSP.
  api = await station("admin");
  restoreNeeded = true;
  await reset(api);
  const cash = await openRole("caja");
  const cook = await openRole("cocina");
  const bar = await openRole("barra");
  if (live) {
    report.entregables = await verifyDeliverables(browser, origin);
    await liveOrder(admin, cash, cook, bar);
    await nav(admin, "intelligence");
    await waitForQuota();
    await ask(admin);
  } else {
    await manualOrder(cash, cook, bar);
    await reset(api);
    await expect(cash.locator(".ops-order-row")).toHaveCount(0);
    await pitch(admin, cash, cook, bar);
    pitchFinished = true;
  }
  await nav(admin, "costs");
  const cdp = await admin.context().newCDPSession(admin);
  // Forzar la petición al servidor para distinguir el fallback SPA de la caché.
  try {
    await cdp.send("Network.enable");
    await cdp.send("Network.setBypassServiceWorker", { bypass: true });
    const response = await admin.reload();
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), false);
    await expect(admin.getByTestId("cost-PROD-01")).toBeVisible();
    assert.equal(new URL(admin.url()).hash, "#costs");
    const internal = await admin.goto(origin + "/reference.html");
    assert.equal(internal.status(), 200);
    await expect(admin.getByRole("heading").first()).toBeVisible();
    assert.equal(new URL(admin.url()).pathname, "/reference.html");
    const reloaded = await admin.reload();
    assert.equal(reloaded.status(), 200);
    assert.equal(reloaded.fromServiceWorker(), false);
    report.rutasInternas = {
      "/#costs": response.status(),
      "/reference.html": reloaded.status(),
      serviceWorkerOmitido: true,
    };
  } finally {
    await cdp.detach();
  }
  await offline(cash);
} finally {
  try {
    if (restoreNeeded) {
      await reset(api);
      const clean = await state(api);
      assert.equal(clean.businessDay, "2026-11-28");
      assert.equal(clean.summary.sales, 0);
      assert.equal(clean.orders.filter((o) => !o.historical).length, 0);
      assert.equal(clean.tickets.length, 0);
      assert.ok(clean.ingredients.every((i) => i.stock === i.initialStock));
      assert.equal(
        clean.ingredients.find((i) => i.id === "INS-01").unitCost,
        0.048,
      );
      report.restauracion = {
        jornada: clean.businessDay,
        ventas: clean.summary.sales,
        pedidosNuevos: 0,
        comandas: 0,
        insumosConSaldoInicial: clean.ingredients.length,
        carneBsKg: 48,
      };
    }
  } finally {
    await browser.close();
    if (pitchFinished)
      report.video = await recorder.render(
        evidencePath("../El-Valle-demo.webm"),
      );
    report.fin = new Date().toISOString();
    await save();
  }
}
assert.equal(
  report.copiloto.cifrasVerificadas,
  true,
  "Ver el modo, la causa y la respuesta en verificacion.json.",
);
assert.deepEqual(report.erroresCsp, []);
assert.deepEqual(report.erroresPagina, []);
console.log("Producción comprobada. Evidencia en docs/evidence/produccion.");
