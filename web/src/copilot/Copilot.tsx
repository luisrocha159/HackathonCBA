import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import type { Lang, State } from "../types";
import { consultCopilot, type CopilotReply } from "../data/copilot";
import {
  factsFor,
  localPlan,
  renderFacts,
  type Headlines,
  type Fact,
} from "../../../supabase/functions/copiloto/contract";
import { copilotCopy as copy } from "../i18n/copilot";
import "./copilot.css";
export function Copilot({
  state,
  lang,
  offline,
  headlines,
}: {
  state: State;
  lang: Lang;
  offline: boolean;
  headlines: Headlines;
}) {
  const t = copy[lang],
    facts = factsFor(state, headlines, lang),
    stamp = JSON.stringify([state.version, lang, offline]);
  const [answer, setAnswer] = useState<{
      stamp: string;
      result: CopilotReply;
      facts: Fact[];
    } | null>(null),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false);
  const current = answer?.stamp === stamp ? answer.result : null;
  const response = current ?? {
    plan: localPlan(lang),
    mode: "local",
    model: null,
    reason: offline ? "offline" : "",
  };
  const format = (s: string) =>
    renderFacts(s, current && answer ? answer.facts : facts, lang);
  async function ask() {
    if (busy) return;
    setBusy(true);
    let result: CopilotReply;
    try {
      if (offline || !navigator.onLine) throw Error("offline");
      result = await consultCopilot(
        state.version,
        lang,
        question.trim(),
        facts,
      );
    } catch (e) {
      result = {
        mode: "local",
        reason: e instanceof Error ? e.message : "unavailable",
        model: null,
        plan: localPlan(lang, question, facts),
      };
    } finally {
      setBusy(false);
    }
    setAnswer({ stamp, result, facts });
  }
  const reason =
    t.reasons[response.reason as keyof typeof t.reasons] ??
    t.reasons.unavailable;
  return (
    <section className="adm-section copilot" data-testid="copilot">
      <header className="adm-section-head">
        <h2>
          <MessageSquareText size={18} /> {t.title}
        </h2>
        <span className="adm-chip" data-testid="copilot-mode">
          {response.mode === "llm"
            ? t.verified + " · " + response.model
            : t.local}
        </span>
      </header>
      <p aria-live="polite" data-testid="copilot-summary">
        {format(response.plan.summary)}
      </p>
      {!!response.reason && response.mode === "local" && (
        <small role="status">{reason}</small>
      )}
      <details>
        <summary>{t.more}</summary>
        <ol>
          {response.plan.recommendations.map((r) => (
            <li key={r.module}>
              <strong>
                {t.modules[r.module]} · {format(r.action)}
              </strong>
              <p>
                {format(r.justification)} {t.risk}: {format(r.risks)}
              </p>
              {r.requiresApproval && <small>{t.approve}</small>}
            </li>
          ))}
        </ol>
      </details>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <label>
          {t.ask}
          <input
            data-testid="copilot-question"
            type="text"
            maxLength={800}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <button
          className="adm-btn"
          type="submit"
          data-testid="copilot-ask"
          disabled={busy}
        >
          {busy ? t.wait : t.send}
        </button>
      </form>
    </section>
  );
}
