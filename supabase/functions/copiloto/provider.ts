import {
  type Fact,
  type Language,
  type Plan,
  planSchema,
  validPlan,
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
export interface Outcome {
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
    referer: string;
    facts: Fact[];
    lang: Language;
    question: string;
  },
  send: typeof fetch = fetch,
): Promise<Outcome> {
  const { key, model, referer, facts, lang, question } = options;
  const models = model === undefined ? defaultModels : [model];
  const deadline = Date.now() + 25000;
  let repaired = false,
    retried = false;
  const attempts: Usage[] = [];
  const finish = (reason: string, plan?: Plan): Outcome => {
    const sum = (key: "inputTokens" | "outputTokens" | "cost") =>
      attempts.length && attempts.every((a) => a[key] !== null)
        ? attempts.reduce((s, a) => s + a[key]!, 0)
        : null;
    return {
      reason,
      plan,
      usage: {
        model: attempts.at(-1)?.model ?? null,
        inputTokens: sum("inputTokens"),
        outputTokens: sum("outputTokens"),
        cost: sum("cost"),
      },
    };
  };
  if (!models.every(allowedModel)) return finish("provider_error");
  try {
    while (Date.now() < deadline) {
      const remaining = deadline - Date.now();
      const response = await send(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          signal: AbortSignal.timeout(Math.max(1, remaining)),
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            "HTTP-Referer": referer,
            "X-OpenRouter-Title": "El Valle",
            "X-OpenRouter-App-Visibility": "hidden",
          },
          body: JSON.stringify({
            models,
            provider: {
              require_parameters: true,
              data_collection: "deny",
              zdr: true,
              max_price: { prompt: 0.3, completion: 1.2 },
              sort: { by: "throughput", partition: "model" },
            },
            reasoning: { effort: "low" },
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "el_valle_plan",
                strict: true,
                schema: planSchema,
              },
            },
            max_tokens: 3000,
            messages: [
              {
                role: "system",
                content:
                  systemPrompt +
                  (repaired
                    ? " Your previous answer failed validation. Rewrite with existing references only; use no other numbers."
                    : ""),
              },
              {
                role: "user",
                content: JSON.stringify({ language: lang, question, facts }),
              },
            ],
          }),
        },
      );
      const json = await response.json().catch(() => null);
      const status = Number(json?.error?.code) || response.status;
      if (status === 429) {
        if (retried) return finish("rate_limit");
        retried = true;
        const delay = retryDelay(response.headers.get("Retry-After"));
        if (Date.now() + delay >= deadline) return finish("rate_limit");
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      if (status === 402) return finish("credits");
      if (!response.ok || !json || json.error) return finish("provider_error");
      const n = (v: unknown) =>
        typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
      attempts.push({
        model: typeof json.model === "string" ? json.model : null,
        inputTokens: n(json.usage?.prompt_tokens),
        outputTokens: n(json.usage?.completion_tokens),
        cost: n(json.usage?.cost),
      });
      if (!models.some((sent) => sent === json.model))
        return finish("provider_error");
      let output;
      try {
        output = JSON.parse(json.choices?.[0]?.message?.content);
      } catch {
        /* La respuesta se somete al mismo validador. */
      }
      if (validPlan(output, facts)) return finish("verified", output);
      if (repaired) return finish("invalid_output");
      repaired = true;
    }
    return finish("timeout");
  } catch (error) {
    return finish(
      error instanceof Error &&
        ["TimeoutError", "AbortError"].includes(error.name)
        ? "timeout"
        : "provider_error",
    );
  }
}
