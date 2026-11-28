import assert from "node:assert/strict";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { reset, rpc, station, state } from "./test-client.mjs";
import { buildPlan } from "../web/src/ai/plan.ts";
import {
  factsFor,
  localPlan,
  validPlan,
} from "../supabase/functions/copiloto/contract.ts";
import { defaultModels } from "../supabase/functions/copiloto/provider.ts";
const cases = JSON.parse(
  await readFile(
    new URL("../tests/fixtures/casos-ia/copiloto.json", import.meta.url),
    "utf8",
  ),
);
const limit = 0.1;
// Dos intentos con 12.000 tokens de entrada como cota conservadora y hasta 1.200 de salida cada uno.
const maxCaseUsd = (2 * (12000 * 0.3 + 1200 * 1.2)) / 1e6;
const client = await station("admin");
const cutoff = "2026-11-28T12:25:00-04:00";
const evidence = new URL(
  "../docs/evidence/copiloto-modelos.json",
  import.meta.url,
);
const cache = new URL("../tmp/copiloto-medicion.json", import.meta.url);
async function persist(path, value) {
  const tmp = new URL(path.href + ".pending");
  await writeFile(tmp, JSON.stringify(value, null, 2) + "\n");
  await rename(tmp, path);
}
async function waitForSlot() {
  // Este banco usa la misma cuenta y el mismo límite de 20/h de la demo.
  const { copilotUsage } = await state(client);
  const recent = copilotUsage
    .map((r) => Date.parse(r.createdAt))
    .filter((t) => t > Date.now() - 3600000)
    .sort((a, b) => b - a);
  if (recent.length < 20) return;
  const wait = Math.max(1000, recent[19] + 3601500 - Date.now());
  console.log(
    "Siguiente cupo a las",
    new Date(Date.now() + wait).toISOString(),
  );
  await sleep(wait);
}
function median(values) {
  const sorted = values.toSorted((a, b) => a - b),
    n = sorted.length;
  return (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2;
}
function summarize(model, runs) {
  const verified = runs.filter((r) => r.verified).length,
    rejections = {};
  for (const run of runs)
    for (const attempt of run.attempts) {
      if (attempt.reason !== "verified")
        rejections[attempt.reason] = (rejections[attempt.reason] ?? 0) + 1;
    }
  const costs = runs.map((r) => r.usd);
  return {
    model,
    cases: runs.length,
    verified,
    verifiedRate: verified / runs.length,
    medianMs: median(runs.map((r) => r.ms)),
    meanUsd: costs.every(Number.isFinite)
      ? costs.reduce((a, b) => a + b, 0) / costs.length
      : null,
    rejections,
    runs,
  };
}
async function measure(s) {
  const p = buildPlan(s, cutoff),
    forecast = p.demand.products.find((x) => x.id === "PROD-01").next;
  const headlines = {
    demand: forecast.mean,
    p10: forecast.p10,
    p90: forecast.p90,
    purchase: p.purchases.items.find((x) => x.id === "INS-01").recommended,
    price: p.prices.find((x) => x.id === "PROD-01").recommended.price,
    anomaly: p.anomalies.filter((x) => x.flagged).length,
  };
  const factsByLanguage = Object.fromEntries(
    ["es", "en"].map((lang) => [lang, factsFor(s, headlines, lang)]),
  );
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([cases, cutoff, factsByLanguage, defaultModels]))
    .digest("hex");
  await mkdir(new URL(".", cache), { recursive: true });
  const resume = process.argv.includes("--resume");
  const ledger = resume
    ? JSON.parse(await readFile(cache, "utf8"))
    : {
        fingerprint,
        runs: [],
        pending: null,
        startedAt: new Date().toISOString(),
      };
  assert.equal(
    ledger.fingerprint,
    fingerprint,
    "El estado o las preguntas cambiaron.",
  );
  assert.equal(
    ledger.pending,
    null,
    "Conciliar el intento incompleto con el registro de uso antes de repetir.",
  );
  const charge = () =>
    ledger.runs.reduce((s, r) => s + (r.usd ?? maxCaseUsd), 0);
  for (const c of cases)
    for (const model of [...defaultModels, "local"]) {
      if (ledger.runs.some((r) => r.requested === model && r.case === c.id))
        continue;
      const facts = factsByLanguage[c.lang];
      let run;
      if (model === "local") {
        const start = performance.now(),
          verified = validPlan(localPlan(c.lang, c.question, facts), facts);
        run = {
          responded: "local",
          verified,
          result: verified ? "verified" : "schema",
          ms: performance.now() - start,
          usd: 0,
          inputTokens: 0,
          outputTokens: 0,
          attempts: [],
        };
      } else {
        if (charge() + maxCaseUsd >= limit)
          throw Error(
            "Presupuesto insuficiente para reservar el siguiente caso.",
          );
        let reply;
        do {
          await waitForSlot();
          ledger.pending = { model, case: c.id };
          await persist(cache, ledger);
          reply = await client.functions.invoke("copiloto", {
            body: {
              version: s.version,
              lang: c.lang,
              question: c.question,
              model,
              facts,
            },
          });
          if (reply.error?.context?.status === 429) {
            ledger.pending = null;
            await persist(cache, ledger);
            await sleep(1500);
          }
        } while (reply.error?.context?.status === 429);
        if (reply.error)
          throw Error(
            "Error en " +
              model +
              " / " +
              c.id +
              " (HTTP " +
              reply.error.context?.status +
              "). Revisar registro de uso.",
          );
        const d = reply.data;
        assert.ok(Array.isArray(d.attempts) && d.attempts.length <= 2);
        assert.ok(d.attempts.every((a) => a.requestedModel === model));
        if (d.mode === "llm") {
          assert.equal(d.model, model);
          assert.ok(validPlan(d.plan, facts));
        }
        run = {
          responded: d.model,
          verified: d.mode === "llm",
          result: d.reason,
          ms: d.latencyMs,
          usd: d.cost,
          inputTokens: d.inputTokens,
          outputTokens: d.outputTokens,
          attempts: d.attempts,
        };
      }
      ledger.pending = null;
      ledger.runs.push({ case: c.id, requested: model, ...run });
      await persist(cache, ledger);
      console.log(c.id, model, run.result, "USD", run.usd);
    }
  const groups = [...defaultModels, "local"].map((m) =>
    summarize(
      m,
      ledger.runs.filter((r) => r.requested === m),
    ),
  );
  const ranked = groups
    .filter((g) => g.model !== "local" && g.verified)
    .sort(
      (a, b) =>
        b.verifiedRate - a.verifiedRate ||
        a.medianMs - b.medianMs ||
        (a.meanUsd ?? Infinity) - (b.meanUsd ?? Infinity),
    );
  const result = {
    source:
      "Mismos hechos del escenario oficial con alza y pedidos 101–103. Cada modelo se fija individualmente. Latencia de la Edge durante el proveedor y su validación, incluido el reintento. Las plantillas se miden en Node. El costo en USD proviene de usage.cost; null indica costo desconocido.",
    asOf: cutoff,
    startedAt: ledger.startedAt,
    measuredAt: new Date().toISOString(),
    cases,
    factsSha256: fingerprint,
    budgetUsd: limit,
    totalUsd: ledger.runs.every((r) => Number.isFinite(r.usd))
      ? charge()
      : null,
    conservativeSpendUsd: charge(),
    recommendation: {
      model: ranked[0]?.model ?? null,
      criterion:
        "Tasa de validación; a igualdad, menor latencia y luego menor costo.",
    },
    models: groups,
  };
  assert.ok(charge() < limit);
  await persist(evidence, result);
}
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
  "La medición requiere la demo recién restaurada.",
);
try {
  await rpc(client, "aplicar_alza_demo", {});
  await rpc(client, "cargar_pedidos_demo", { referenceStates: true });
  const snapshot = await state(client);
  assert.equal(snapshot.summary.sales, 504);
  await measure(snapshot);
} finally {
  await reset(client);
}
