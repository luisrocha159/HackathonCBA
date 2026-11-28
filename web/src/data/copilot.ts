import { supabase } from "./client";
import {
  validPlan,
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
  const deadline = AbortSignal.timeout(22000);
  const { data, error } = await supabase.functions.invoke("copiloto", {
    body: { version, lang, question, facts },
    signal: deadline,
  });
  if (deadline.aborted) throw Error("timeout");
  if (error) {
    const status = error.context instanceof Response ? error.context.status : 0;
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
  if (
    !data ||
    !["local", "llm"].includes(data.mode) ||
    !validPlan(data.plan, facts) ||
    (data.mode === "llm" && typeof data.model !== "string")
  )
    throw Error("invalid_output");
  return data;
}
