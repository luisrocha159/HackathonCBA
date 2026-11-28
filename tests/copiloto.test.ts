import test from "node:test";
import assert from "node:assert/strict";
import {
  factsFor,
  localPlan,
  validPlan,
  verifyFacts,
  renderFacts,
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
    { id: "INS-01", name: "Carne", stock: 440, unit: "g", unitCost: 0.056 },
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
};
const facts = factsFor(
  state,
  { demand: 11, purchase: 200, price: 29, anomaly: 1 },
  "es",
);
const plan = localPlan("es");
test("el contrato coteja el catálogo completo y la precisión de Postgres", () => {
  assert.deepEqual(verifyFacts(state, facts, "es"), facts);
  for (const key of ["value", "label", "unit", "source", "key"]) {
    const changed = structuredClone(facts);
    Object.assign(changed.at(-1)!, { [key]: key === "value" ? 4 : "otro" });
    assert.equal(verifyFacts(state, changed, "es"), null);
  }
  assert.equal(verifyFacts(state, facts.slice(1), "es"), null);
});
test("el validador rechaza cifras inventadas, referencias falsas, sintaxis inválida y cambios sin aprobación", () => {
  assert.ok(validPlan(plan, facts));
  assert.match(renderFacts(plan.summary, facts, "es"), /504 Bs/);
  for (const text of [
    "[[H5]] y 125 bolivianos",
    "[[H999]]",
    "[H1]",
    "[[H1]] con ３ pedidos",
    "[[H1]] más cinco unidades",
    "Sin referencia",
  ])
    assert.equal(validPlan({ ...plan, summary: text }, facts), false);
  assert.equal(
    validPlan(
      {
        ...plan,
        recommendations: [
          { ...plan.recommendations[0], requiresApproval: false },
        ],
      },
      facts,
    ),
    false,
  );
});
const options = {
  key: "fake",
  referer: "https://local.invalid",
  lang: "es" as const,
  question: "compras",
  facts,
};
const answer = (p: unknown) =>
  Response.json({
    model: defaultModels[0],
    choices: [{ message: { content: JSON.stringify(p) } }],
    usage: { prompt_tokens: 30, completion_tokens: 10, cost: 0.004 },
  });
test("OpenRouter respeta Retry-After y repara una respuesta; contabiliza los intentos facturados", async () => {
  const replies = [
    new Response(null, { status: 429, headers: { "Retry-After": "0" } }),
    answer({ ...plan, summary: "99" }),
    answer(plan),
  ];
  const result = await askProvider(options, async (_url, init) => {
    const b = JSON.parse(String(init!.body));
    assert.deepEqual(b.models, defaultModels);
    assert.deepEqual(b.provider, {
      require_parameters: true,
      data_collection: "deny",
      zdr: true,
      max_price: { prompt: 0.3, completion: 1.2 },
      sort: { by: "throughput", partition: "model" },
    });
    assert.deepEqual(b.reasoning, { effort: "low" });
    assert.equal(b.max_tokens, 3000);
    assert.equal(b.response_format.json_schema.strict, true);
    return replies.shift()!;
  });
  assert.equal(result.reason, "verified");
  assert.equal(result.usage.cost, 0.008);
  assert.equal(result.usage.inputTokens, 60);
  assert.equal(replies.length, 0);
});
test("crédito insuficiente incluso con HTTP 200, segundo rechazo, saturación y timeout dan salida local", async () => {
  const cases: [string, () => Response][] = [
    ["credits", () => Response.json({ error: { code: 402 } })],
    ["invalid_output", () => answer({ summary: "[[H999]]" })],
    [
      "rate_limit",
      () =>
        new Response(null, { status: 429, headers: { "Retry-After": "0" } }),
    ],
  ];
  for (const [reason, make] of cases) {
    let tries = 0;
    const result = await askProvider(options, async () => {
      tries++;
      return make();
    });
    assert.equal(result.reason, reason);
    assert.equal(tries, reason === "credits" ? 1 : 2);
    assert.equal(result.plan, undefined);
  }
  assert.equal(
    (
      await askProvider(options, async () => {
        throw new DOMException("test", "TimeoutError");
      })
    ).reason,
    "timeout",
  );
});

test("la lista cerrada bloquea modelos externos y conserva el orden de respaldo", async () => {
  assert.deepEqual(defaultModels, [
    "deepseek/deepseek-v4.1-flash",
    "z-ai/glm-5.3-flash",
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
  let sent = 0;
  // @ts-expect-error El llamador externo también se comprueba en ejecución.
  const blocked = await askProvider(
    { ...options, model: "otro/modelo" },
    async () => {
      sent++;
      return answer(plan);
    },
  );
  assert.equal(sent, 0);
  assert.equal(blocked.reason, "provider_error");
  const mismatch = await askProvider(
    { ...options, model: defaultModels[1] },
    async (_, init) => {
      assert.deepEqual(JSON.parse(String(init?.body)).models, [
        defaultModels[1],
      ]);
      return answer(plan);
    },
  );
  assert.equal(mismatch.plan, undefined);
  assert.equal(mismatch.usage.cost, 0.004);
});
