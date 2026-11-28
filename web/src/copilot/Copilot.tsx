import { useMemo, useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import type { Module as PlanModule } from "../admin/PlanHeadlines";
import type { Lang, State } from "../types";
import { consultCopilot, type CopilotReply } from "../data/copilot";
import {
  factsFor,
  isRestaurantQuestion,
  localPlan,
  renderFacts,
  type Headlines,
  type Module as CopilotModule,
  type Fact,
} from "../../../supabase/functions/copiloto/contract";
import { copilotCopy as copy } from "../i18n/copilot";
import { Chefcito, type Expression } from "./Chefcito";
import "./copilot.css";
const destination = {
  demand: "demand",
  purchase: "purchases",
  price: "prices",
  anomaly: "anomalies",
} satisfies Record<CopilotModule, PlanModule>;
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
  onJump,
}: {
  state: State;
  lang: Lang;
  offline: boolean;
  headlines: Headlines;
  onJump: (module: PlanModule) => void;
}) {
  const t = copy[lang];
  const [turn, setTurn] = useState<Turn | null>(null);
  const [question, setQuestion] = useState("");
  const [outOfScope, setOutOfScope] = useState(false);
  const [helpMode, setHelpMode] = useState<"auto" | "pinned" | "dismissed">(
    "auto",
  );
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

  const opening = localPlan(lang, "", facts).recommendations;
  const priorities =
    headlines.anomaly > 0
      ? [
          ...opening.filter((r) => r.module === "anomaly"),
          ...opening.filter((r) => r.module !== "anomaly"),
        ]
      : opening;

  async function ask(value = question) {
    if (current.pending) return;
    const submitted = value.trim();
    if (!isRestaurantQuestion(submitted)) {
      setOutOfScope(true);
      setTurn(null);
      return;
    }
    setOutOfScope(false);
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
      if (error instanceof Error && error.message === "out_of_scope") {
        setOutOfScope(true);
        setTurn((active) => active === preview ? null : active);
        return;
      }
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
      <header className="adm-section-head chefcito-heading">
        <Chefcito lang={lang} expression={expression} />
        <div className="copilot-welcome">
          <h2>{t.title}</h2>
          <p>{t.greeting}</p>
        </div>
      </header>
      <ul className="copilot-priorities">
        {priorities.slice(0, 3).map((action) => (
          <li key={action.module}>
            <button
              type="button"
              className="ui-button ui-text"
              onClick={() => onJump(destination[action.module])}
            >
              {renderFacts(action.action, facts, lang)}
              <ArrowRight aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="copilot-reply" hidden={outOfScope || (!turn && !offline)}>
        <Chefcito lang={lang} expression={expression} size={32} />
        <div className="copilot-bubble">
          <div className="copilot-mode-row">
            <span
              className={
                "status-chip" + (response.mode === "llm" ? " is-green" : "")
              }
              data-testid="copilot-mode"
            >
              {response.mode === "llm" ? t.verified : t.local}
            </span>
            {response.mode === "local" && (
              <div
                className="copilot-help"
                data-help={helpMode}
                onMouseLeave={() => {
                  if (
                    helpMode === "dismissed" &&
                    !document.activeElement?.closest(".copilot-help")
                  )
                    setHelpMode("auto");
                }}
              >
                <button
                  type="button"
                  className="ui-button ui-icon ui-text"
                  aria-label={t.helpLabel}
                  aria-describedby="copilot-local-help"
                  onClick={() =>
                    setHelpMode(helpMode === "pinned" ? "dismissed" : "pinned")
                  }
                  onFocus={() => {
                    if (helpMode === "dismissed") setHelpMode("auto");
                  }}
                  onBlur={() => {
                    if (helpMode !== "pinned") setHelpMode("auto");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setHelpMode("dismissed");
                  }}
                >
                  <Info aria-hidden="true" />
                </button>
                <span role="tooltip" id="copilot-local-help">
                  {t.localHelp}
                </span>
              </div>
            )}
          </div>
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
        </div>
      </div>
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
            placeholder={t.example}
            maxLength={800}
            value={question}
            required
            aria-describedby={outOfScope ? "copilot-scope" : undefined}
            aria-invalid={outOfScope || undefined}
            onChange={(e) => {
              setQuestion(e.target.value);
              setOutOfScope(false);
            }}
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
      {outOfScope && <p id="copilot-scope" role="alert">{t.reasons.out_of_scope}</p>}
      <div className="copilot-questions">
        <strong>{t.suggested}</strong>
        <ul>
          {t.questions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                className="ui-button"
                disabled={current.pending}
                onClick={() => {
                  setQuestion(suggestion);
                  void ask(suggestion);
                }}
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
