import test from "node:test";
import assert from "node:assert/strict";
import {
  factsFor,
  formatFact,
  identifiersFor,
  localPlan,
  planFailure,
  renderFacts,
  validPlan,
  verifyFacts,
} from "../supabase/functions/copiloto/contract.ts";
import {
  askProvider,
  auditModelConfig,
  defaultModels,
} from "../supabase/functions/copiloto/provider.ts";
const state = {
  version: 4,
  summary: { sales: 504 },
  ingredients: [
    {
      id: "INS-01",
      name: "Carne",
      stock: 440,
      unit: "g",
      unitCost: 0.056,
      supplierId: "PROV-01",
    },
    {
      id: "INS-12",
      name: "Soda botella 500 ml",
      stock: 44,
      unit: "unid",
      unitCost: 4.5,
      supplierId: "PROV-07",
    },
  ],
  products: [
    {
      id: "PROD-01",
      name: "Clásico",
      exactCost: 12.52,
      margin: 55.3,
      price: 28,
    },
  ],
  orders: [
    {
      id: 101,
      table: 3,
      total: 208,
      historical: false,
      createdAt: "2026-11-28T12:15:00-04:00",
      items: [{ productId: "PROD-01", name: "Clásico", quantity: 6 }],
    },
  ],
};
const facts = factsFor(
  state,
  { demand: 11.17, purchase: 200, price: 29, anomaly: 1, p10: 6, p90: 17 },
  "es",
);
const plan = localPlan("es");
test("reconstruye hechos e identificadores desde el estado y verifica el intervalo", () => {
  assert.deepEqual(verifyFacts(state, facts, "es"), facts);
  for (const key of [
    "value",
    "label",
    "unit",
    "source",
    "key",
    "identifiers",
  ]) {
    const changed = structuredClone(facts);
    Object.assign(
      changed.find((f) => f.key === "INS-12.stock")!,
      { [key]: key === "value" ? 4 : "otro" },
    );
    assert.equal(verifyFacts(state, changed, "es"), null);
  }
  const swapped = structuredClone(facts);
  swapped.find((f) => f.key === "p10")!.value = 19;
  assert.equal(verifyFacts(state, swapped, "es"), null);
  assert.equal(verifyFacts(state, facts.slice(1), "es"), null);
  assert.equal(facts.find((f) => f.key === "PED-101.PROD-01")?.value, 6);
  assert.match(
    localPlan(
      "en",
      "How much was order #101?",
      factsFor(state, { demand: 1, purchase: 0, price: 28, anomaly: 0 }, "en"),
    ).summary,
    /Table 3/,
  );
  assert.match(
    localPlan("es", "¿Cuál es el intervalo?", facts).summary,
    /\[\[H\d+\]\] a \[\[H\d+\]\]/,
  );
});
test("admite nombres completos, identificadores conocidos y palabras numéricas sin unidad", () => {
  for (const text of [
    "#101 en Mesa 3: [[H5]].",
    "PED-101 · Table 3 · [[H1]].",
    "PROD-01 / INS-12 / PROV-07: [[H2]].",
    "P10–P90: [[H1]].",
    "Soda botella 500 ml · [[H3]].",
    "Bottled soda 500 ml · [[H3]].",
    "Hay dos opciones y tres alternativas para [[H1]].",
    "Consider two alternatives for [[H1]].",
  ])
    assert.equal(planFailure({ ...plan, summary: text }, facts), null, text);
  assert.equal(validPlan(plan, facts), true);
  for (const r of plan.recommendations) {
    assert.equal(
      validPlan(
        { ...plan, recommendations: [{ ...r, requiresApproval: false }] },
        facts,
      ),
      r.module === "demand",
    );
  }
});
test("bloquea valores explícitos, nombres parciales, referencias y códigos inventados en ambos idiomas", () => {
  for (const text of [
    "125 bolivianos",
    "500 ml",
    "500 ml de soda",
    "Bottled soda 500 ml extra: 500 ml",
    "#109",
    "Mesa 333",
    "Table 34",
    "PROD-010",
    "INS-99",
    "PROV-77",
    "PED-1010",
    "XP90",
    "P900",
    "３ pedidos",
    "cinco unidades",
    "veintidós gramos",
    "two litres",
    "two-percent",
    "two hundred dollars",
    "trescientos bolivianos",
    "Bs diez",
    "five dollars",
    "tres por ciento",
    "three bottles",
    "dos horas",
    "Bs #101",
    "Mesa 3 kg",
    "P90%",
    "12:15",
    "28/11/2026",
    "diez de noviembre",
    "tres clásicos",
    "two sodas",
    "dos envases",
    "a las doce",
    "dos de enero",
    "January first",
    "at two o’clock",
  ])
    assert.equal(
      planFailure({ ...plan, summary: "[[H1]] " + text }, facts),
      "disallowed_number",
      text,
    );
  assert.equal(
    planFailure({ ...plan, summary: "[[H999]]" }, facts),
    "unknown_reference",
  );
  assert.equal(
    planFailure({ ...plan, summary: "[H1]" }, facts),
    "unknown_reference",
  );
  assert.equal(
    planFailure({ ...plan, summary: "Sin referencia" }, facts),
    "missing_reference",
  );
  assert.equal(
    planFailure({ ...plan, recommendations: [{}] }, facts),
    "schema",
  );
});
test("formatea Bs, unidades, alertas, gramos, porcentajes y horas de Bolivia", () => {
  const f = (value: number, unit: string, lang: "en" | "es" = "es") =>
    formatFact({ ...facts[0], value, unit }, lang);
  assert.equal(
    renderFacts("[[H1]] / [[H5]]", facts, "es"),
    "11,2 unidades / Bs 504,00",
  );
  assert.equal(f(1, "alertas"), "1 alerta");
  assert.equal(f(1, "alerts", "en"), "1 alert");
  assert.equal(f(1.04, "unid", "en"), "1 unit");
  assert.equal(f(5, "unid"), "5 unidades");
  assert.equal(f(1234.6, "g"), "1.235 g");
  assert.equal(f(500.35, "ml"), "500 ml");
  assert.equal(f(55.33, "%"), "55,3 %");
  assert.equal(f(-4, "pp", "en"), "-4.0 pp");
  assert.equal(f(0.056, "Bs/g"), "Bs 56,00/kg");
  assert.equal(f(1500, "Bs", "en"), "Bs 1,500.00");
  assert.equal(
    formatFact(
      facts.find((f) => f.key === "PED-101.time")!,
      "en",
    ),
    "12:15",
  );
});
const options = {
  key: "fake",
  referer: "https://local.invalid",
  lang: "es" as const,
  question: "compras",
  facts,
};
const answer = (
  content: string,
  model: string = defaultModels[0],
  finish = "stop",
) =>
  Response.json({
    model,
    choices: [{ finish_reason: finish, message: { content } }],
    usage: { prompt_tokens: 30, completion_tokens: 10, cost: 0.004 },
  });
test("repara una respuesta fijada, conserva ambas causas, suma la facturación y aplica los filtros", async () => {
  const replies = [
    answer("{", defaultModels[1], "length"),
    answer(JSON.stringify(plan), defaultModels[1]),
  ];
  const result = await askProvider(
    { ...options, model: defaultModels[1] },
    async (_url, init) => {
      const b = JSON.parse(String(init!.body));
      assert.equal(b.model, defaultModels[1]);
      assert.equal(b.models, undefined);
      assert.deepEqual(b.reasoning, { effort: "none" });
      assert.equal(b.max_tokens, 1200);
      assert.equal(b.response_format.json_schema.strict, true);
      assert.deepEqual(b.provider, {
        require_parameters: true,
        data_collection: "deny",
        zdr: true,
        max_price: { prompt: 0.3, completion: 1.2 },
        sort: { by: "throughput", partition: "model" },
      });
      assert.deepEqual(
        JSON.parse(b.messages[1].content).allowedIdentifiers,
        identifiersFor(facts),
      );
      return replies.shift()!;
    },
  );
  assert.equal(result.reason, "verified");
  assert.deepEqual(
    result.attempts.map((a) => [a.reason, a.finishReason]),
    [
      ["truncated", "length"],
      ["verified", "stop"],
    ],
  );
  assert.equal(result.usage.cost, 0.008);
  assert.equal(result.usage.inputTokens, 60);
});
test("prueba el modelo de respaldo solo después de agotar la reparación del principal", async () => {
  const requests: string[] = [];
  const replies = [
    answer("["),
    answer(JSON.stringify({ ...plan, summary: "[[H888]]" })),
    answer(JSON.stringify(plan), defaultModels[1]),
  ];
  const result = await askProvider(options, async (_, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body.model);
    assert.equal(
      body.reasoning.effort,
      body.model === defaultModels[0] ? "low" : "none",
    );
    return replies.shift()!;
  });
  assert.deepEqual(requests, [defaultModels[0], ...defaultModels]);
  assert.deepEqual(
    result.attempts.map((a) => a.reason),
    ["invalid_json", "unknown_reference", "verified"],
  );
  assert.equal(result.usage.model, defaultModels[1]);
  assert.equal(result.usage.cost, 0.012);
});
test("las salidas locales conservan el motivo, el modelo solicitado y las métricas desconocidas", async () => {
  const cases: [string, () => Response, number][] = [
    ["credits", () => Response.json({ error: { code: 402 } }), 1],
    [
      "rate_limit",
      () =>
        new Response(null, { status: 429, headers: { "Retry-After": "0" } }),
      2,
    ],
    [
      "disallowed_number",
      () => answer(JSON.stringify({ ...plan, summary: "25 Bs [[H1]]" })),
      2,
    ],
    [
      "schema",
      () => answer(JSON.stringify({ ...plan, recommendations: [] })),
      2,
    ],
    ["provider_error", () => answer(JSON.stringify(plan), defaultModels[1]), 1],
  ];
  for (const [reason, make, length] of cases) {
    const result = await askProvider(
      { ...options, model: defaultModels[0] },
      async () => make(),
    );
    assert.equal(result.reason, reason);
    assert.equal(result.attempts.length, length);
    assert.ok(
      result.attempts.every((a) => a.requestedModel === defaultModels[0]),
    );
    assert.equal(result.plan, undefined);
  }
  const timeout = await askProvider(options, async () => {
    throw new DOMException("test", "TimeoutError");
  });
  assert.equal(timeout.reason, "timeout");
  assert.equal(timeout.usage.cost, null);
  assert.equal(timeout.attempts[0].model, null);
});
test("la lista cerrada niega una configuración o modelo ajeno", async () => {
  assert.deepEqual(defaultModels, [
    "z-ai/glm-5.3-flash",
    "deepseek/deepseek-v4.1-flash",
  ]);
  const errors: string[] = [];
  auditModelConfig(
    [defaultModels[1], "otro/modelo", defaultModels[0], "otro/modelo"].join(
      ",",
    ),
    (...args) => errors.push(args.join(" ")),
  );
  assert.equal(errors.length, 1);
  assert.match(errors[0], /otro\/modelo/);
  const blocked = await askProvider(
    // @ts-expect-error La selección externa se comprueba también en ejecución.
    { ...options, model: "otro/modelo" },
    async () => {
      throw Error("unexpected call");
    },
  );
  assert.equal(blocked.reason, "provider_error");
  assert.equal(blocked.attempts.length, 0);
});

test("los extremos citados del pronóstico conservan el orden del intervalo", () => {
  const lo = facts.find((f) => f.key === "p10")!.id;
  const hi = facts.find((f) => f.key === "p90")!.id;
  assert.equal(
    planFailure({ ...plan, summary: `De [[${hi}]] a [[${lo}]].` }, facts),
    "inverted_interval",
  );
  assert.equal(
    planFailure({ ...plan, summary: `From [[${lo}]] to [[${hi}]].` }, facts),
    null,
  );
});
