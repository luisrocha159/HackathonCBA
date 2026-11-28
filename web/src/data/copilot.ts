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
  const { data, error } = await supabase.functions.invoke("copiloto", {
    body: { version, lang, question, facts },
    signal: AbortSignal.timeout(42000),
  });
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
