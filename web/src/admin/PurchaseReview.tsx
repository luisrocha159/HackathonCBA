import { useMemo, useState } from "react";
import { ArrowRight, Check, ClipboardList, X } from "lucide-react";
import { recommend } from "../ai/plan";
import { serviceTime } from "../ai/model-state";
import { cash, itemName, quantity, term, translator } from "../i18n";
import { planText } from "../i18n/plan";
import { apiMessage } from "../errors";
import type { PurchaseProposal, State } from "../types";
import type { Plan } from "./PlanHeadlines";
import type { PageProps } from "./settings";
import { PurchaseDetails } from "./PlanDetails";
import { inventoryText, type Language } from "./messages";
import { DataTable, Notice, Section } from "./ui";
export type Decision = "Aprobada" | "Rechazada";
type Draft = { version: number; asOf: string; horizon: number; day: string };
const storageKey = "valle-purchase-preview";
function readDraft(version: number, day: string): Draft | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    return saved?.version === version &&
      saved.day === day &&
      typeof saved.asOf === "string" &&
      Number.isInteger(saved.horizon) &&
      saved.horizon >= 1 &&
      saved.horizon <= 7
      ? saved
      : null;
  } catch {
    return null;
  }
}
export function PurchaseReview({
  state,
  lang,
  actions,
  offline,
  plan,
  onReview,
}: PageProps & {
  plan: Plan;
  onReview: (id: number, decision: Decision) => void;
}) {
  const t = translator(lang),
    text = planText(lang);
  const [draft, setDraft] = useState<Draft | null>(() =>
    readDraft(state.version, state.businessDay),
  );
  const [horizon, setHorizon] = useState(draft?.horizon ?? 1);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pending = state.recommendations.find(
    (r) =>
      r.type === "compras" &&
      r.status === "Pendiente" &&
      r.businessDay === state.businessDay,
  );
  const fresh = draft?.version === state.version;
  const preview = useMemo(
    () => (draft && fresh ? recommend(state, draft.horizon, draft.asOf) : null),
    [draft, fresh, state],
  );
  const data: PurchaseProposal | undefined =
    preview ?? (pending?.type === "compras" ? pending.data : undefined);
  function keep(next: Draft | null) {
    setDraft(next);
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* The local preview remains available in memory. */
    }
  }
  async function save() {
    if (!draft || !preview || busy) return;
    setBusy(true);
    setError("");
    try {
      await actions.guardarRecomendacion({
        horizon: draft.horizon,
        version: draft.version,
        proposal: preview,
      });
      keep(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failure"));
    } finally {
      setBusy(false);
    }
  }
  const detailed =
    preview ??
    (pending?.type === "compras" &&
    pending.data.model === "Newsvendor" &&
    pending.data.items.every((line) => "criticalRatio" in line)
      ? (pending.data as Plan["purchases"])
      : undefined);
  const beef = data?.items.find((i) => i.id === "INS-01");
  return (
    <div className="plan-review">
      <div className="adm-buttons">
        <label className="plan-inline-label">
          {text("horizon")}
          <select
            value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button
          className="ui-button"
          data-testid="ai-generate-purchases"
          disabled={busy}
          onClick={() => {
            setError("");
            keep({
              version: state.version,
              day: state.businessDay,
              asOf: plan.asOf,
              horizon,
            });
          }}
        >
          <ClipboardList size={15} />
          {t("generate")}
        </button>
      </div>
      {draft && !fresh && <p role="status">{text("staleDraft")}</p>}
      {data && (
        <div className="plan-purchase-draft">
          <h3>
            {draft
              ? t("localProposal")
              : text("previousSaved") + " #" + pending?.id}
          </h3>
          <p>
            {text("horizon")} · {data.horizon}
          </p>
          <p>
            {text("estimate")} <b>{cash(lang, data.total)}</b>
            {beef && (
              <>
                {" "}
                · {itemName(lang, beef.id, beef.name)}{" "}
                <b data-testid="ai-draft-beef">
                  {quantity(lang, beef.recommended, beef.unit)}
                </b>
              </>
            )}
          </p>
          <details className="plan-line">
            <summary>
              {t("proposal")} ·{" "}
              {data.items.filter((i) => i.recommended > 0).length}
            </summary>
            {detailed ? (
              <PurchaseDetails data={detailed} lang={lang} />
            ) : (
              <DataTable
                label={t("proposal")}
                columns={[
                  text("ingredient"),
                  text("baseline"),
                  text("next"),
                  text("estimate"),
                ]}
              >
                {data.items
                  .filter((i) => i.recommended || i.traditional)
                  .map((i) => (
                    <tr key={i.id}>
                      <th scope="row">{itemName(lang, i.id, i.name)}</th>
                      <td>{quantity(lang, i.traditional, i.unit)}</td>
                      <td>{quantity(lang, i.recommended, i.unit)}</td>
                      <td>{cash(lang, i.estimatedCost)}</td>
                    </tr>
                  ))}
              </DataTable>
            )}
          </details>
        </div>
      )}
      {draft ? (
        <button
          className="ui-button ui-primary"
          disabled={offline || busy || !fresh}
          onClick={() => void save()}
          data-testid="ai-save-purchases"
          aria-busy={busy}
        >
          {t("saveProposal")}
        </button>
      ) : (
        <div className="adm-buttons">
          <button
            className="ui-button ui-primary"
            data-testid="ai-approve-purchases"
            disabled={
              offline || !pending || !data?.items.some((i) => i.recommended > 0)
            }
            onClick={() => pending && onReview(pending.id, "Aprobada")}
          >
            <Check size={16} />
            {t("approve")}
          </button>
          <button
            className="ui-button ui-reject"
            data-testid="ai-reject-purchases"
            disabled={offline || !pending}
            onClick={() => pending && onReview(pending.id, "Rechazada")}
          >
            <X size={16} />
            {t("reject")}
          </button>
          {pending && <small>{term(lang, pending.status)}</small>}
        </div>
      )}
      {!draft && !pending && <small>{text("saveFirst")}</small>}
      {error && <Notice text={apiMessage(error, lang)} error />}
    </div>
  );
}

export function PurchaseSuggestion({
  state,
  lang,
}: {
  state: State;
  lang: Language;
}) {
  const t = inventoryText(lang);
  const labels = planText(lang);
  const proposal = useMemo(
    () => recommend(state, 1, serviceTime(state)),
    [state],
  );
  const lines = proposal.items.filter(
    (line) => line.recommended || line.traditional,
  );
  return (
    <Section
      className="inventory-suggestion"
      title={t("suggestion")}
      subtitle={t("suggestionIntro")}
      tools={
        <a className="ui-button ui-primary" href="#intelligence">
          {t("review")} <ArrowRight aria-hidden="true" />
        </a>
      }
    >
      {lines.length ? (
        <DataTable
          label={t("suggestion")}
          columns={[
            labels("ingredient"),
            labels("traditional"),
            labels("next"),
          ]}
        >
          {lines.map((line) => (
            <tr key={line.id}>
              <th scope="row">{itemName(lang, line.id, line.name)}</th>
              <td>{quantity(lang, line.traditional, line.unit)}</td>
              <td>
                <strong>{quantity(lang, line.recommended, line.unit)}</strong>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <p>{t("noSuggestion")}</p>
      )}
      <p className="inventory-suggestion-total">
        {labels("estimate")} <strong>{cash(lang, proposal.total)}</strong>
      </p>
    </Section>
  );
}
