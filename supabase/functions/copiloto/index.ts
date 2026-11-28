import { isRestaurantQuestion, localPlan, verifyFacts } from "./contract.ts";
import {
  allowedModel,
  askProvider,
  auditModelConfig,
  validSpendLimit,
  type Outcome,
} from "./provider.ts";
const env = (k: string) => Deno.env.get(k) || "";
const project = env("SUPABASE_URL");
const allowedOrigin = env("COPILOT_ORIGIN");
auditModelConfig(env("OPENROUTER_MODELS"));
function permitted(origin: string) {
  try {
    const u = new URL(origin);
    return (
      u.origin === origin &&
      ((["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
        ["http:", "https:"].includes(u.protocol)) ||
        origin === allowedOrigin)
    );
  } catch {
    return false;
  }
}
function publicKey() {
  return (
    env("SUPABASE_ANON_KEY") ||
    (Object.values(
      JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS") || "{}"),
    )[0] as string)
  );
}
function serviceKey() {
  return (
    env("SUPABASE_SERVICE_ROLE_KEY") ||
    (Object.values(
      JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"),
    )[0] as string)
  );
}
Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  const cors: Record<string, string> = {
    Vary: "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && permitted(origin))
    Object.assign(cors, {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
    });
  const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: cors });
  if (origin && !permitted(origin)) return reply({ error: "origin" }, 403);
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const auth = req.headers.get("Authorization") || "";
  if (!auth.match(/^Bearer [^\s]+$/i)) return reply({ error: "session" }, 401);
  const rpc = (name: string, body: object, service = false) => {
    const key = service ? serviceKey() : publicKey();
    return fetch(project + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: service ? "Bearer " + key : auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7000),
    });
  };
  try {
    // PostgREST verifica la firma y la caducidad del JWT antes de ejecutar obtener_estado.
    const stateReply = await rpc("obtener_estado", {});
    if (!stateReply.ok)
      return reply(
        { error: "session" },
        [401, 403].includes(stateReply.status) ? stateReply.status : 503,
      );
    const state = await stateReply.json();
    if (state.role !== "admin") return reply({ error: "admin" }, 403);
    if (Number(req.headers.get("content-length")) > 40000)
      return reply({ error: "size" }, 413);
    const raw = await req.text();
    if (raw.length > 40000) return reply({ error: "size" }, 413);
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return reply({ error: "request" }, 400);
    }
    if (
      !input ||
      !["es", "en"].includes(input.lang) ||
      typeof input.question !== "string" ||
      input.question.length > 800
    )
      return reply({ error: "request" }, 400);
    if (!isRestaurantQuestion(input.question))
      return reply({ error: "out_of_scope" }, 422);
    if (state.version !== input.version) return reply({ error: "stale" }, 409);
    const facts = verifyFacts(state, input.facts, input.lang);
    if (!facts) return reply({ error: "facts" }, 422);
    if (input.model !== undefined && !allowedModel(input.model))
      return reply({ error: "model" }, 400);
    if (input.maxSpendUsd !== undefined && !validSpendLimit(input.maxSpendUsd))
      return reply({ error: "budget_limit" }, 400);
    const reservation = await rpc("reservar_consulta_copiloto", {});
    if (!reservation.ok) {
      const msg = await reservation.text();
      return reply(
        { error: /límite/i.test(msg) ? "rate_limit" : "reservation" },
        /límite/i.test(msg) ? 429 : 503,
      );
    }
    const { id } = await reservation.json();
    const start = performance.now(),
      key = env("OPENROUTER_API_KEY");
    const result: Outcome = key
      ? await askProvider({
          key,
          model: input.model,
          maxSpendUsd: input.maxSpendUsd,
          referer: allowedOrigin || project,
          lang: input.lang,
          facts,
          question: input.question,
        })
      : {
          reason: "no_key",
          conservativeSpendUsd: 0,
          attempts: [],
          usage: {
            model: null,
            inputTokens: null,
            outputTokens: null,
            cost: null,
          },
        };
    const latencyMs = Math.round(performance.now() - start);
    const log = await rpc(
      "finalizar_consulta_copiloto",
      {
        payload: {
          id,
          ...result.usage,
          latencyMs,
          validation: result.reason,
          attempts: result.attempts,
        },
      },
      true,
    );
    if (!log.ok) return reply({ error: "usage_log" }, 503);
    return reply({
      mode: result.plan ? "llm" : "local",
      reason: result.reason,
      attempts: result.attempts,
      conservativeSpendUsd: result.conservativeSpendUsd,
      plan: result.plan || localPlan(input.lang, input.question, facts),
      ...result.usage,
      latencyMs,
    });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
});
