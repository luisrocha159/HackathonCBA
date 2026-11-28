import {
  type Fact,
  type Language,
  type Plan,
  planSchema,
  normalizePlan,
  type Normalization,
  identifiersFor,
  ordersForQuestion,
  orderLookupFacts,
  orderLookupSummary,
  formatFact,
} from "./contract.ts";
import { systemPrompt } from "./prompt.ts";
export const defaultModels = [
  "deepseek/deepseek-v4.1-flash",
  "z-ai/glm-5.3-flash",
] as const;
type Model = (typeof defaultModels)[number];
export function allowedModel(value: unknown): value is Model {
  return defaultModels.some((model) => model === value);
}
// La configuración externa se audita sin permitir que cambie el respaldo de la demo.
export function auditModelConfig(raw: string, log = console.error) {
  for (const id of new Set(
    raw
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  )) {
    if (!allowedModel(id)) {
      const label = /^[a-z0-9.-]{1,60}\/[a-z0-9.-]{1,100}$/i.test(id)
        ? id
        : "(formato inválido)";
      log("OPENROUTER_MODELS: modelo no permitido, ignorado", label);
    }
  }
}
export interface Usage {
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cost: number | null;
}
export interface Attempt extends Usage {
  requestedModel: Model;
  normalizations?: Normalization[];
  reason: string;
  status: number | null;
  finishReason: string | null;
  latencyMs: number;
}
export const maxAttemptUsd = (12000 * 0.3 + 1200 * 1.2) / 1e6;
export const providerDeadlineMs = 20_000;
const fallbackReserveMs = 7_000;
export function validSpendLimit(limit: unknown): limit is number {
  return (
    typeof limit === "number" &&
    Number.isFinite(limit) &&
    limit > 0 &&
    limit <= 0.03
  );
}
export interface Outcome {
  conservativeSpendUsd: number;
  attempts: Attempt[];
  plan?: Plan;
  reason: string;
  usage: Usage;
}
export function retryDelay(header: string | null) {
  if (!header) return 1000;
  const seconds = Number(header);
  return Number.isFinite(seconds)
    ? Math.max(0, seconds * 1000)
    : Math.max(0, Date.parse(header) - Date.now()) || 1000;
}
export async function askProvider(
  options: {
    key: string;
    model?: Model;
    maxSpendUsd?: number;
    referer: string;
    facts: Fact[];
    lang: Language;
    question: string;
  },
  send: typeof fetch = fetch,
): Promise<Outcome> {
  const { key, model, referer, facts, lang, question } = options;
  const models = model === undefined ? defaultModels : [model];
  const deadline = Date.now() + providerDeadlineMs;
  let conservativeSpendUsd = 0;
  const attempts: Attempt[] = [];
  const finish = (reason: string, plan?: Plan): Outcome => {
    const sum = (field: "inputTokens" | "outputTokens" | "cost") =>
      attempts.length && attempts.every((a) => a[field] !== null)
        ? attempts.reduce((total, a) => total + a[field]!, 0)
        : null;
    return {
      reason,
      plan,
      attempts,
      conservativeSpendUsd,
      usage: {
        model: attempts.at(-1)?.model ?? null,
        inputTokens: sum("inputTokens"),
        outputTokens: sum("outputTokens"),
        cost: sum("cost"),
      },
    };
  };
  if (!models.every(allowedModel)) return finish("provider_error");
  if (
    options.maxSpendUsd !== undefined &&
    !validSpendLimit(options.maxSpendUsd)
  )
    return finish("budget_limit");
  const matching = ordersForQuestion(facts, question);
  const orders = matching.length
    ? matching
    : facts.filter((f) => f.key.startsWith("PED-") && f.key.endsWith(".total"));
  const selected = new Set(orders.slice(0, 3).map((o) => o.key.split(".")[0]));
  const lookup = orderLookupFacts(facts, question);
  const supplied = facts.filter(
    (f) => f.key.startsWith("PED-") ? selected.has(f.key.split(".")[0]) : !lookup.length,
  );
  const allowedIdentifiers = identifiersFor(supplied);
  const referenceIds = lookup.map(({ id }) => id);
  const context = lookup.length ? {
    allowedIdentifiers,
    requestedFacts: lookup.map((f) => [f.id, f.label, formatFact(f, lang), f.source]),
  } : {
    language: lang, question, allowedIdentifiers,
    facts: supplied.map((f) => [f.id, f.label, formatFact(f, lang), f.source]),
  };
  const lookupSchema = {
    type: "object",
    additionalProperties: false,
    required: ["references"],
    properties: {
      references: {
        type: "array",
        minItems: lookup.length,
        maxItems: lookup.length,
        items: { type: "string", enum: referenceIds },
      },
    },
  };
  let correction: { reason: string; rejectedLiteral?: string; validReferences: string[] } | undefined;
  for (const requestedModel of models) {
    const modelDeadline =
      models.length > 1 && requestedModel === defaultModels[0]
        ? deadline - fallbackReserveMs
        : deadline;
    for (let i = 0; i < 2; i++) {
      const remaining = modelDeadline - Date.now();
      if (remaining <= 0) break;
      if (
        options.maxSpendUsd !== undefined &&
        conservativeSpendUsd + maxAttemptUsd > options.maxSpendUsd
      )
        return finish("budget_limit");
      const body = JSON.stringify({
        model: requestedModel,
        provider: {
          require_parameters: true,
          data_collection: "deny",
          zdr: true,
          max_price: { prompt: 0.3, completion: 1.2 },
          sort: { by: "throughput", partition: "model" },
        },
        reasoning: {
          effort:
            requestedModel === "deepseek/deepseek-v4.1-flash" ? "none" : "low",
        },
        response_format: {
          type: "json_schema",
          json_schema: {
            name: lookup.length ? "el_valle_order_lookup" : "el_valle_plan",
            strict: true,
            schema: lookup.length ? lookupSchema : planSchema,
          },
        },
        max_tokens: lookup.length ? 256 : 1200,
        messages: [
          { role: "system", content: lookup.length
              ? "Select the registered order facts. Each requestedFacts row starts with a reference ID. Return the ID from every row once, without brackets, as the references array. Return only the JSON object."
              : systemPrompt },
          { role: "user", content: JSON.stringify({ ...context, correction }) },
        ],
      });
      // El banco fija como techo de entrada los bytes completos más margen de plantilla.
      if (new TextEncoder().encode(body).length + 512 > 12_000)
        return finish("context_limit");
      const attempt: Attempt = {
        requestedModel,
        model: null,
        finishReason: null,
        status: null,
        inputTokens: null,
        outputTokens: null,
        cost: null,
        latencyMs: 0,
        reason: "provider_error",
      };
      attempts.push(attempt);
      const start = performance.now();
      let plan: Plan | undefined;
      let delay = 0;
      let rejectedLiteral: string | undefined;
      try {
        const response = await send(
          "https://openrouter.ai/api/v1/chat/completions",
          {
            method: "POST",
            signal: AbortSignal.timeout(remaining),
            headers: {
              Authorization: "Bearer " + key,
              "Content-Type": "application/json",
              "HTTP-Referer": referer,
              "X-OpenRouter-Title": "El Valle",
              "X-OpenRouter-App-Visibility": "hidden",
            },
            body,
          },
        );
        attempt.status = response.status;
        const raw = await response.text();
        let json;
        try {
          json = JSON.parse(raw);
        } catch {
          /* El estado HTTP sigue disponible. */
        }
        attempt.status = Number(json?.error?.code) || response.status;
        attempt.model = typeof json?.model === "string" ? json.model : null;
        const n = (v: unknown) =>
          typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
        attempt.inputTokens = n(json?.usage?.prompt_tokens);
        attempt.outputTokens = n(json?.usage?.completion_tokens);
        attempt.cost = n(json?.usage?.cost);
        const choice = json?.choices?.[0];
        attempt.finishReason =
          typeof choice?.finish_reason === "string"
            ? choice.finish_reason
            : null;
        if (attempt.status === 402) attempt.reason = "credits";
        else if (attempt.status === 429) {
          attempt.reason = "rate_limit";
          delay = retryDelay(response.headers.get("Retry-After"));
        } else if (response.ok && !json?.error) {
          if (!json) attempt.reason = "invalid_json";
          else if (attempt.model !== requestedModel)
            attempt.reason = "provider_error";
          else if (attempt.finishReason === "length")
            attempt.reason = "truncated";
          else if (attempt.finishReason && attempt.finishReason !== "stop")
            attempt.reason = "provider_error";
          else {
            try {
              let candidate = JSON.parse(choice?.message?.content);
              if (lookup.length) {
                const refs = candidate?.references;
                if (
                  !candidate || Object.keys(candidate).length !== 1 ||
                  !Array.isArray(refs)
                ) {
                  attempt.reason = "schema_campos_plan";
                  candidate = null;
                } else if (refs.some((id) => !referenceIds.includes(id))) {
                  attempt.reason = "unknown_reference";
                  candidate = null;
                } else if (refs.length !== referenceIds.length || !referenceIds.every((id) => refs.includes(id))) {
                  attempt.reason = "missing_relevant_reference";
                  candidate = null;
                } else {
                  candidate = { summary: orderLookupSummary(lookup), recommendations: [] };
                }
              }
              if (candidate !== null || !lookup.length) {
                const result = normalizePlan(candidate, supplied, question);
                if ("failure" in result) {
                  attempt.reason = result.failure;
                  rejectedLiteral = result.literal;
                } else {
                  attempt.reason = "verified";
                  plan = result.plan;
                  if (result.normalizations.length)
                    attempt.normalizations = result.normalizations;
                }
              }
            } catch {
              attempt.reason = "invalid_json";
            }
          }
        }
      } catch (error) {
        if (
          error instanceof Error &&
          ["TimeoutError", "AbortError"].includes(error.name)
        )
          attempt.reason = "timeout";
      } finally {
        attempt.latencyMs = Math.round(performance.now() - start);
        conservativeSpendUsd += attempt.cost ?? maxAttemptUsd;
      }
      if (Date.now() >= deadline) return finish("timeout");
      if (plan) return finish("verified", plan);
      if (attempt.reason === "credits") return finish(attempt.reason);
      if (attempt.reason === "provider_error" || attempt.reason === "timeout")
        break;
      if (i === 0 && delay > 0) {
        if (Date.now() + delay >= modelDeadline) break;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      correction = {
        reason: attempt.reason,
        rejectedLiteral,
        validReferences: lookup.length ? referenceIds : supplied.map((f) => f.id),
      };
    }
  }
  return finish(attempts.at(-1)?.reason ?? "provider_error");
}
