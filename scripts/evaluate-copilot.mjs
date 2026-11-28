import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { station, state } from "./test-client.mjs";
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
const client = await station("admin"),
  s = await state(client);
if (
  s.businessDay !== "2026-11-28" ||
  s.summary.orders ||
  s.purchases.length ||
  s.movements.length ||
  s.prices.some((p) => p.origin === "registrado")
)
  throw Error("La comparación requiere el escenario oficial inicial.");
const cutoff = s.businessDay + "T12:25:00-04:00",
  p = buildPlan(s, cutoff);
const headlines = {
  demand: p.demand.products.find((x) => x.id === "PROD-01").next.mean,
  purchase: p.purchases.items.find((x) => x.id === "INS-01").recommended,
  price:
    p.prices.find((x) => x.id === "PROD-01")?.recommended.price ??
    s.products.find((x) => x.id === "PROD-01").price,
  anomaly: p.anomalies.filter((x) => x.flagged).length,
};
async function run(model, c) {
  const facts = factsFor(s, headlines, c.lang);
  if (model === "local") {
    const started = performance.now();
    const valid = validPlan(localPlan(c.lang, c.question), facts);
    const elapsed = performance.now() - started;
    return {
      case: c.id,
      requested: model,
      responded: "local",
      verified: valid,
      result: valid ? "verified" : "invalid_output",
      ms: elapsed,
      usd: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
  }
  const { data, error } = await client.functions.invoke("copiloto", {
    body: {
      version: s.version,
      lang: c.lang,
      question: c.question,
      model,
      facts,
    },
  });
  if (error)
    throw Error(
      "Falló el ensayo " +
        model +
        " / " +
        c.id +
        " (" +
        error.context?.status +
        ")",
    );
  if (data.mode === "llm") {
    assert.equal(data.model, model);
    assert.ok(validPlan(data.plan, facts));
  }
  return {
    case: c.id,
    requested: model,
    responded: data.model,
    verified: data.mode === "llm",
    result: data.reason,
    ms: data.latencyMs,
    usd: data.cost,
    inputTokens: data.inputTokens,
    outputTokens: data.outputTokens,
  };
}
function median(values) {
  const v = values.toSorted((a, b) => a - b);
  return v.length % 2
    ? v[(v.length - 1) / 2]
    : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
}
const groups = await Promise.all(
  [...defaultModels, "local"].map(async (model) => {
    const runs = [];
    for (const c of cases) runs.push(await run(model, c));
    const costs = runs.map((r) => r.usd);
    return {
      model,
      cases: runs.length,
      verified: runs.filter((r) => r.verified).length,
      verifiedRate: runs.filter((r) => r.verified).length / runs.length,
      medianMs: median(runs.map((r) => r.ms)),
      meanUsd: costs.every((n) => typeof n === "number")
        ? costs.reduce((a, b) => a + b, 0) / costs.length
        : null,
      runs,
    };
  }),
);
const ranked = groups
  .filter((g) => g.model !== "local" && g.verified > 0)
  .sort(
    (a, b) =>
      b.verifiedRate - a.verifiedRate ||
      a.medianMs - b.medianMs ||
      (a.meanUsd ?? Infinity) - (b.meanUsd ?? Infinity),
  );
const result = {
  source:
    "Escenario oficial inicial. Cada opción usa las mismas tres preguntas y hechos. Latencia remota medida en la Edge durante la consulta al proveedor, incluida la validación y posibles reintentos. Costo remoto en USD según usage.cost. Un costo desconocido se conserva como null. El modo local mide generación y validación de plantillas en Node, sin red ni tokens.",
  asOf: cutoff,
  measuredAt: new Date().toISOString(),
  cases,
  recommendation: {
    model: ranked[0]?.model ?? null,
    criterion:
      "Mayor tasa de validación; en caso de empate, menor latencia mediana para la demo y luego menor costo medio.",
  },
  models: groups,
};
await writeFile(
  new URL("../docs/evidence/copiloto-modelos.json", import.meta.url),
  JSON.stringify(result, null, 2) + "\n",
);
for (const { runs, ...summary } of groups) console.log(summary);
