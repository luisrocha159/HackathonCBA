import { supabase } from "./client";
import { allowedModel } from "../../../supabase/functions/copiloto/provider";
import {
  planFailure,
  type Fact,
  type Language,
  type Plan,
} from "../../../supabase/functions/copiloto/contract";
export interface CopilotReply {
  mode: "llm" | "local";
  reason: string;
  model: string | null;
  plan: Plan;
  latencyMs?: number;
  cost?: number | null;
}
export async function consultCopilot(
  version: number,
  lang: Language,
  question: string,
  facts: Fact[],
): Promise<CopilotReply> {
  // Incluye el viaje de red y un margen breve para registrar el último intento.
  const controller = new AbortController();
  let timer: number;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      reject(Error("timeout"));
      controller.abort();
    }, 22_000);
  });
  const request = supabase.functions.invoke("copiloto", {
    body: { version, lang, question, facts },
    signal: controller.signal,
  });
  const { data, error } = await Promise.race([request, timeout]).finally(() =>
    window.clearTimeout(timer),
  );
  if (error) {
    const response = error.context instanceof Response ? error.context : null;
    const status = response?.status ?? 0;
    if (status === 422 && (await response?.json().catch(() => null))?.error === "out_of_scope")
      throw Error("out_of_scope");
    throw Error(
      status === 409
        ? "stale"
        : status === 429
          ? "rate_limit"
          : status === 422
            ? "facts"
            : "unavailable",
    );
  }
  // Los rechazos de la Edge conservan el plan que ya mostró el dispositivo.
  if (data?.mode === "local")
    throw Error(
      (typeof data.reason === "string" && data.reason) || "unavailable",
    );
  if (
    data?.mode !== "llm" ||
    data.reason !== "verified" ||
    !allowedModel(data.model)
  )
    throw Error("invalid_output");
  const failure = planFailure(data.plan, facts, question);
  if (failure) throw Error(failure);
  return data;
}
