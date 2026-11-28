// Ensayo facturado de la ruta de producción, sin fijar un modelo.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { reset, rpc, station, state } from "./test-client.mjs";
import { advanceOfficialTickets, takeOfficialOrders, updateBeefPrice } from "./test-live-scenario.mjs";
import { buildPlan } from "../web/src/ai/plan.ts";
import { factsFor } from "../supabase/functions/copiloto/contract.ts";
import { maxAttemptUsd } from "../supabase/functions/copiloto/provider.ts";

const cases = JSON.parse(
  await readFile(
    new URL("../tests/fixtures/casos-ia/copiloto.json", import.meta.url),
  ),
);
const evidence = new URL(
  "../docs/evidence/copiloto-modelos.json",
  import.meta.url,
);
const original = JSON.parse(await readFile(evidence));
assert.deepEqual(cases, original.cases);
const screenshots = new URL("../docs/evidence/fase5/", import.meta.url);
const checkpoint = new URL("../tmp/copiloto-flujo-5.json", import.meta.url);
const budget = 0.02;
const appOrigin = process.env.COPILOT_APP_ORIGIN;
if (appOrigin) {
  const u = new URL(appOrigin);
  assert.ok(u.origin === appOrigin && u.protocol === "https:" && u.hostname.endsWith(".vercel.app"),
    "COPILOT_APP_ORIGIN debe ser el origen https exacto de Vercel.");
}
const edgeEndpoint = process.env.VITE_SUPABASE_URL + "/functions/v1/copiloto";
let client;
async function persist(path, value) {
  const temp = new URL(path.href + ".partial");
  await writeFile(temp, JSON.stringify(value, null, 2) + "\n");
  await rename(temp, path);
}
async function waitForSlot() {
  while (true) {
    const times = (await state(client)).copilotUsage
      .map((r) => Date.parse(r.createdAt))
      .filter((t) => t > Date.now() - 3600000)
      .sort((a, b) => b - a);
    if (times.length < 20) return;
    const until = times[19] + 3601500;
    console.log("Siguiente cupo:", new Date(until).toISOString());
    await sleep(Math.max(1000, until - Date.now()));
  }
}
function statistics(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    medianMs: (sorted[4] + sorted[5]) / 2,
    p90Ms: sorted[Math.ceil(sorted.length * 0.9) - 1],
  };
}
// Un intento vencido puede facturarse. El detalle de su generación permite
// conciliar el importe sin volver a enviarlo ni considerar su costo cero.
function charged(attempt) {
  return attempt.cost ?? attempt.billing?.usd ?? null;
}
function spend(ledger) {
  return ledger.runs.reduce(
    (sum, run) =>
      sum +
      run.attempts.reduce(
        (subtotal, a) => subtotal + (charged(a) ?? maxAttemptUsd),
        0,
      ),
    0,
  );
}
async function measure(snapshot) {
  const plan = buildPlan(snapshot, original.asOf);
  const forecast = plan.demand.products.find((x) => x.id === "PROD-01").next;
  const headlines = {
    demand: forecast.mean,
    p10: forecast.p10,
    p90: forecast.p90,
    purchase: plan.purchases.items.find((x) => x.id === "INS-01").recommended,
    price: plan.prices.find((x) => x.id === "PROD-01").recommended.price,
    anomaly: plan.anomalies.filter((x) => x.flagged).length,
  };
  const facts = Object.fromEntries(
    ["es", "en"].map((lang) => [lang, factsFor(snapshot, headlines, lang)]),
  );
  const historicalModels = original.models
    .map((m) => m.model)
    .filter((m) => m !== "local");
  assert.equal(
    createHash("sha256")
      .update(JSON.stringify([cases, original.asOf, facts, historicalModels]))
      .digest("hex"),
    original.factsSha256,
    "Los hechos deben coincidir con la fase 4.",
  );
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([cases, original.asOf, facts]))
    .digest("hex");
  const ledger = JSON.parse(await readFile(checkpoint));
  if (ledger.fingerprint === null) ledger.fingerprint = fingerprint;
  assert.equal(ledger.fingerprint, fingerprint);
  const app = appOrigin ? null : await preview({
    configFile: "web/vite.config.ts",
    preview: { port: 0, host: "127.0.0.1" },
    logLevel: "error",
  });
  const origin = appOrigin ?? ("http://127.0.0.1:" + app.httpServer.address().port);
  ledger.frontendOrigin ??= appOrigin ?? "localhost";
  assert.equal(ledger.frontendOrigin, appOrigin ?? "localhost");
  ledger.edgeEndpoint = edgeEndpoint;
  await persist(checkpoint, ledger);
  let browser;
  try {
    try {
      browser = await chromium.launch({ channel: "chrome" });
    } catch {
      browser = await chromium.launch();
    }
    const page = await browser.newPage({
      serviceWorkers: "block",
      viewport: { width: 1440, height: 940 },
      locale: "es-BO",
      timezoneId: "America/La_Paz",
      reducedMotion: "reduce",
    });
    await page.goto(origin);
    await page.locator('[data-role="admin"]').click();
    const dialog = page.getByRole("dialog");
    for (const digit of "1234")
      await dialog.getByRole("button", { name: digit, exact: true }).click();
    await dialog.locator("[type=submit]").click();
    await page.locator("#work h1").first().waitFor();
    await page.goto(origin + "/#intelligence");
    const ask = page.getByTestId("copilot-ask"),
      mode = page.getByTestId("copilot-mode");
    for (const c of cases) {
      if (ledger.runs.some((r) => r.case === c.id)) continue;
      await waitForSlot();
      const before = (await state(client)).copilotUsage;
      const known = new Set(before.map((r) => r.id));
      const remaining = budget - spend(ledger) - 0.00000001;
      assert.ok(
        remaining > maxAttemptUsd,
        "Se agotó el presupuesto disponible.",
      );
      await page
        .getByRole("button", { name: c.lang.toUpperCase(), exact: true })
        .click();
      await page.getByTestId("copilot-question").fill(c.question);
      let sent = 0,
        payloadError;
      const endpoint = "**/functions/v1/copiloto";
      await page.route(endpoint, async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        const body = route.request().postDataJSON();
        try {
          assert.equal(route.request().url(), edgeEndpoint);
          assert.equal(body.version, snapshot.version);
          assert.equal(body.lang, c.lang);
          assert.equal(body.question, c.question);
          assert.equal(body.model, undefined);
          assert.deepEqual(body.facts, facts[c.lang]);
          assert.equal(sent, 0);
        } catch (e) {
          payloadError = e;
          return route.abort();
        }
        sent++;
        return route.continue({
          postData: JSON.stringify({ ...body, maxSpendUsd: remaining }),
        });
      });
      ledger.pending = c.id;
      await persist(checkpoint, ledger);
      const start = performance.now();
      await ask.click();
      await expect(ask).toBeEnabled({ timeout: 26000 });
      const browserMs = Math.round(performance.now() - start);
      await page.unroute(endpoint);
      if (payloadError)
        throw Error(
          "El contexto enviado difiere del corte oficial; consulta detenida.",
          { cause: payloadError },
        );
      assert.equal(sent, 1);
      let audit;
      await expect
        .poll(
          async () => {
            const fresh = (await state(client)).copilotUsage.filter(
              (r) => !known.has(r.id),
            );
            assert.ok(
              fresh.length <= 1,
              "Se detectaron consultas simultáneas en la cuenta de la demo.",
            );
            audit = fresh[0];
            return Boolean(audit && audit.validation !== "pendiente");
          },
          { timeout: 22000 },
        )
        .toBe(true);
      const attempts = audit.attempts;
      assert.ok(
        attempts.length > 0 &&
          attempts[0].requestedModel === "deepseek/deepseek-v4.1-flash",
      );
      const label = await mode.innerText();
      const verified =
        audit.validation === "verified" &&
        audit.model !== null &&
        label.includes(audit.model);
      const conservative = attempts.reduce(
        (s, a) => s + (a.cost ?? maxAttemptUsd),
        0,
      );
      assert.ok(conservative <= remaining);
      const run = {
        case: c.id,
        lang: c.lang,
        question: c.question,
        usageId: audit.id,
        verified,
        servedBy: verified ? audit.model : "local",
        lastModel: audit.model,
        result: verified
          ? "verified"
          : audit.validation === "verified"
            ? "local_in_browser"
            : audit.validation,
        edgeMs: audit.latencyMs,
        browserMs,
        usd: audit.cost,
        conservativeSpendUsd: conservative,
        attempts,
      };
      if (verified) {
        run.renderedSummary = await page
          .getByTestId("copilot-summary")
          .innerText();
      }
      ledger.runs.push(run);
      ledger.pending = null;
      await persist(checkpoint, ledger);
      console.log(c.id, run.servedBy, run.result, "USD", run.usd);
      if (verified && ["pedido-mesa", "order-time", "table"].includes(c.id)) {
        const summary = run.renderedSummary;
        const orderAnswer =
          c.id === "order-time"
            ? summary.includes("12:20") && summary.includes("216.00")
            : c.id === "pedido-mesa"
              ? summary.includes("208,00")
              : summary.includes("103");
        if (orderAnswer && (!ledger.screenshotCase || c.id === "order-time")) {
          await page.evaluate(() => {
            window.scrollTo(0, 0);
            return document.fonts.ready;
          });
          await page.screenshot({
            path: new URL("plan-del-dia.png", screenshots).pathname,
          });
          ledger.screenshotCase = c.id;
          await persist(checkpoint, ledger);
        }
      }
    }
  } finally {
    await browser?.close();
    await app?.close();
  }
  ledger.finishedAt ??= new Date().toISOString();
  await persist(checkpoint, ledger);
  await publish(ledger);
}
async function publish(ledger) {
  const runs = ledger.runs;
  assert.deepEqual(
    runs.map((r) => [r.case, r.question]),
    cases.map((c) => [c.id, c.question]),
  );
  for (const run of runs) {
    const charges = run.attempts.map(charged);
    run.billedUsd = charges.includes(null)
      ? null
      : charges.reduce((sum, n) => sum + n, 0);
    run.conservativeSpendUsd = charges.reduce(
      (sum, n) => sum + (n ?? maxAttemptUsd),
      0,
    );
  }
  const verified = runs.filter((r) => r.verified).length;
  const totalUsd = runs.every((r) => r.billedUsd !== null)
    ? runs.reduce((s, r) => s + r.billedUsd, 0)
    : null;
  const attempts = runs.flatMap((r) => r.attempts);
  function counts(values) {
    return Object.fromEntries(
      [...new Set(values)].map((v) => [
        v,
        values.filter((x) => x === v).length,
      ]),
    );
  }
  const phase5Flow = {
    frontendOrigin: ledger.frontendOrigin,
    edgeEndpoint: ledger.edgeEndpoint,
    edgeDeadlineMs: 20000,
    browserDeadlineMs: 22000,
    fallbackReserveMs: 7000,
    asOf: original.asOf,
    startedAt: ledger.startedAt,
    measuredAt: ledger.finishedAt,
    factsSha256: ledger.fingerprint,
    methodology:
      "Diez preguntas de fase 4 desde el navegador. Ruta desplegada sin fijar modelo; solo se añade el límite de gasto restante. Mediana de los dos tiempos centrales y p90 por rango más próximo sobre las diez consultas. browserMs incluye el envío por clic y la recepción en la interfaz. edgeMs incluye los intentos al proveedor y la validación.",
    models: ["deepseek/deepseek-v4.1-flash", "z-ai/glm-5.3-flash"],
    budgetUsd: budget,
    totalUsd: totalUsd === null ? null : Number(totalUsd.toFixed(12)),
    billingSource:
      "usage.cost en la respuesta. Si el cuerpo venció, billing.usd corresponde a usage en el detalle de la generación de OpenRouter. usd conserva el dato original de la Edge y billedUsd el total conciliado.",
    conservativeSpendUsd: spend(ledger),
    verified,
    verifiedRate: verified / runs.length,
    servedBy: counts(runs.map((r) => r.servedBy)),
    attemptReasons: counts(attempts.map((a) => a.reason)),
    normalizations: counts(attempts.flatMap((a) => a.normalizations ?? [])),
    edge: statistics(runs.map((r) => r.edgeMs)),
    browser: statistics(runs.map((r) => r.browserMs)),
    screenshotCase: ledger.screenshotCase ?? null,
    runs,
  };
  assert.ok(spend(ledger) < budget);
  await persist(evidence, { ...original, phase5Flow });
}
if (process.argv.includes("--finalize")) {
  await publish(JSON.parse(await readFile(checkpoint)));
  process.exit(0);
}
assert.equal(original.phase5Flow, undefined, "El ensayo de fase 5 ya está publicado.");
await mkdir(new URL(".", checkpoint), { recursive: true });
if (process.argv.includes("--resume")) {
  const ledger = JSON.parse(await readFile(checkpoint));
  assert.equal(ledger.pending, null,
    "Conciliar el turno pendiente con el registro de uso antes de continuar.");
} else {
  const ledger = { startedAt: new Date().toISOString(), fingerprint: null, pending: null, runs: [] };
  // La creación exclusiva impide iniciar por accidente una segunda medición facturada.
  await writeFile(checkpoint, JSON.stringify(ledger, null, 2) + "\n", { flag: "wx" });
}
client = await station("admin");
const initial = await state(client);
assert.ok(
  initial.businessDay === "2026-11-28" &&
    !initial.summary.orders &&
    !initial.movements.length &&
    !initial.purchases.length &&
    !initial.prices.some((p) => p.origin === "registrado") &&
    !initial.counts.length &&
    !initial.salePrices.length &&
    !initial.orderTimePilot &&
    !initial.recommendations.length,
  "La medición requiere la demo restaurada.",
);
await mkdir(screenshots, { recursive: true });
try {
  await updateBeefPrice(client);
  await takeOfficialOrders(await station("caja"));
  await advanceOfficialTickets(client);
  const snapshot = await state(client);
  assert.equal(snapshot.summary.sales, 504);
  await measure(snapshot);
} finally {
  await reset(client);
}
