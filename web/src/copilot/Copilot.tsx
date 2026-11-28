import { useMemo, useState } from "react";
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
import { Chefcito, type Expression } from "./Chefcito";
import "./copilot.css";
interface Turn {
  version: number;
  lang: Lang;
  offline: boolean;
  question: string;
  result: CopilotReply;
  pending: boolean;
  facts: Fact[];
}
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
  const t = copy[lang];
  const [turn, setTurn] = useState<Turn | null>(null);
  const [question, setQuestion] = useState("");
  const facts = useMemo(
    () => factsFor(state, headlines, lang),
    [state, headlines, lang],
  );
  function localTurn(submitted: string, reason: string, pending = false): Turn {
    return {
      version: state.version,
      lang,
      offline,
      question: submitted,
      result: {
        mode: "local",
        reason,
        model: null,
        plan: localPlan(lang, submitted, facts),
      },
      pending,
      facts,
    };
  }
  // Un cambio de contexto invalida también la identidad del turno pendiente,
  // incluso si el operador vuelve al idioma original antes de recibirlo.
  if (
    turn &&
    (turn.version !== state.version ||
      turn.lang !== lang ||
      turn.offline !== offline)
  ) {
    setTurn(
      localTurn(
        turn.question,
        offline ? "offline" : turn.version !== state.version ? "stale" : "",
      ),
    );
  }
  const current = turn ?? localTurn("", offline ? "offline" : "");
  const response = current.result;
  const format = (s: string) => renderFacts(s, current.facts, lang);

  async function ask() {
    if (current.pending) return;
    const submitted = question.trim();
    const connected = !offline && navigator.onLine;
    const preview = localTurn(submitted, connected ? "" : "offline", connected);
    setTurn(preview);
    if (!connected) return;
    let result: CopilotReply;
    try {
      result = await consultCopilot(
        state.version,
        lang,
        submitted,
        preview.facts,
      );
    } catch (error) {
      result = {
        ...preview.result,
        reason: error instanceof Error ? error.message : "unavailable",
      };
    }
    setTurn((active) =>
      active === preview ? { ...preview, result, pending: false } : active,
    );
  }
  const expression: Expression = current.pending
    ? "thinking"
    : response.mode === "llm"
      ? "happy"
      : offline || turn
        ? "calm"
        : state.alerts.length || headlines.anomaly
          ? "alert"
          : "greeting";
  const reason =
    t.reasons[response.reason as keyof typeof t.reasons] ??
    t.reasons.unavailable;
  return (
    <section className="adm-section copilot" data-testid="copilot">
      <header className="adm-section-head">
        <div className="chefcito-heading">
          <Chefcito lang={lang} expression={expression} />
          <h2>{t.title}</h2>
        </div>
        <span className="status-chip" data-testid="copilot-mode">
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
      {response.plan.recommendations.length > 0 && (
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
      )}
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
          className="ui-button ui-primary"
          type="submit"
          data-testid="copilot-ask"
          disabled={current.pending}
          aria-busy={current.pending}
        >
          {current.pending ? t.wait : t.send}
        </button>
      </form>
    </section>
  );
}
