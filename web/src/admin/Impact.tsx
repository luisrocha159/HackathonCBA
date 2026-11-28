import { useMemo, useState } from "react";
import { impactSensitivity, monthlyImpact } from "../ai/impact";
import seed from "../ai/assumptions.json";
import { cash, dateLabel, itemName, measure, number, quantity } from "../i18n";
import { assumptionCopy } from "../i18n/assumptions";
import { impactText } from "../i18n/impact";
import type { PageProps } from "./settings";
import { DataTable, Empty, Modal, Section } from "./ui";

const mainKeys = [
  "operatingDaysPerMonth",
  "maxIncrease",
  "elasticity",
  "inventoryEventsPerMonth",
  "orderTimeTargetSeconds",
];
export function Impact({
  state,
  lang,
  asOf,
  actions,
  offline,
  onAssumptions,
}: PageProps & { asOf: string; onAssumptions: () => void }) {
  const t = impactText(lang);
  const m = useMemo(() => monthlyImpact(state, asOf), [state, asOf]);
  const [key, select] = useState("base.PROD-01");
  const [recording, setRecording] = useState(false);
  const sensitivity = useMemo(
    () =>
      [...mainKeys, key].map((k) => ({
        key: k,
        results: impactSensitivity(state, asOf, k, m.buying),
      })),
    [state, asOf, m, key],
  );
  const format = (v: number) => cash(lang, v);
  const num = (v: number) => number(lang, v, 0, 1);
  const tag = (label: string) => (
    <span className="status-chip is-amber">{label}</span>
  );
  const assumption = (key: string) => {
    const row =
      state.assumptions?.find((a) => a.key === key) ??
      seed.find((a) => a.key === key)!;
    const copy = assumptionCopy(
      lang,
      { ...row, origin: "supuesto", changedAt: "" },
      state,
    );
    return { ...copy, sourceUnit: row.unit };
  };
  const stock = state.ingredients.find((i) => i.id === m.count.ingredient)!;
  const pilot = state.orderTimePilot;
  const simulatedDays = m.buying.days;
  const { model, traditional } = m.buying;
  return (
    <div className="plan-day">
      <Section
        title={t("overview")}
        tools={
          <button className="ui-button" onClick={onAssumptions}>
            {t("adjust")}
          </button>
        }
      >
        <div className="impact-summary">
          <div className="plan-result">
            <strong data-testid="ai-impact-total">{format(m.total)}</strong>
            <span>
              {t("recovered")} · {format(m.recovered)}
            </span>
            <span>
              {t("expiry")} · {format(m.expiry)}
            </span>
          </div>
          <div>
            {tag(t("scenario"))} {tag(t("synthetic"))}
            <p>{t("scope")}</p>
            <small>
              {dateLabel(lang, asOf)} · {dateLabel(lang, asOf, true)} · Bolivia
            </small>
          </div>
        </div>
      </Section>
      <details className="adm-section plan-disclosure">
        <summary>{t("details")}</summary>
        <div className="plan-day">
          <Section title={t("margin")} subtitle={t("basis")}>
            <p>
              {tag(t("assumption"))} {num(m.days)} {t("shifts")} ·{" "}
              {tag(t("scenario"))}
            </p>
            <p>{t("erosionFormula")}</p>
            <p>{t("recoveryFormula")}</p>
            {m.prices.length === 0 && <Empty>{t("noRise")}</Empty>}
            <DataTable
              label={t("margin")}
              columns={[
                t("item"),
                t("rise"),
                t("units"),
                t("erosion"),
                t("recovered"),
              ]}
            >
              {m.prices.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{itemName(lang, p.id, p.name)}</th>
                  <td>{format(p.costRise)}</td>
                  <td>
                    {num(p.baseUnits)} → {num(p.recommended.units)}
                  </td>
                  <td>{format(p.erosion)}</td>
                  <td>{format(p.recovered)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">{t("total")}</th>
                <td />
                <td />
                <td>{format(m.erosion)}</td>
                <td>{format(m.recovered)}</td>
              </tr>
            </DataTable>
          </Section>
          <Section title={t("purchasing")} subtitle={t("policies")}>
            <p>
              {tag(t("synthetic"))} {t("sample")} · {num(simulatedDays)}　
              {tag(t("assumption"))} {num(m.days)} {t("shifts")}
            </p>
            <DataTable
              label={t("purchasing")}
              columns={[
                t("metric"),
                t("traditional"),
                t("model"),
                t("monthly"),
              ]}
            >
              <tr>
                <th scope="row">{t("missed")}</th>
                <td>{num(traditional.missedPlates)}</td>
                <td>{num(model.missedPlates)}</td>
                <td>{num(m.stockoutPlates)}</td>
              </tr>
              <tr>
                <th scope="row">{t("shortage")}</th>
                <td>{format(traditional.shortage)}</td>
                <td>{format(model.shortage)}</td>
                <td>{format(m.shortage)}</td>
              </tr>
              <tr>
                <th scope="row">{t("expiry")}</th>
                <td>{format(traditional.expiry)}</td>
                <td>{format(model.expiry)}</td>
                <td>{format(m.expiry)}</td>
              </tr>
            </DataTable>
          </Section>
          <Section title={t("count")} subtitle={t("countFormula")}>
            <p>
              {tag(t(m.count.synthetic ? "synthetic" : "data"))}{" "}
              {t(m.count.synthetic ? "case" : "latest")} ·{" "}
              {itemName(lang, stock.id, stock.name)}
            </p>
            <p data-testid="ai-impact-inventory">
              |{quantity(lang, m.count.physical, stock.unit)} −{" "}
              {quantity(lang, m.count.theoretical, stock.unit)}| ×{" "}
              {cash(lang, m.count.unitCost, 4)}/{stock.unit} ={" "}
              <b>{format(m.count.amount)}</b>
            </p>
            {!m.count.flagged && <p>{t("normal")}</p>}
            <p>
              {tag(t("assumption"))} {num(m.frequency)} {t("frequency")} ×{" "}
              {format(m.count.flagged ? m.count.amount : 0)} ={" "}
              <b>{format(m.inventory)}</b> · {t("detected")}
            </p>
            <p>{t("investigate")}</p>
          </Section>
          <Section title={t("time")} subtitle={t("clock")}>
            <p>
              {tag(t("assumption"))} {t("target")} · {num(m.time)}{" "}
              {t("interval")}
            </p>
            <p data-testid="ai-impact-pilot">
              {tag(t("data"))}{" "}
              {pilot
                ? t("result") +
                  " · " +
                  num(pilot.seconds) +
                  " " +
                  t("interval") +
                  " · " +
                  dateLabel(lang, pilot.recordedAt) +
                  " · " +
                  dateLabel(lang, pilot.recordedAt, true)
                : t("pending")}
            </p>
            {pilot && (
              <p>
                {t("diff")} · {num(pilot.seconds)} − {num(m.time)} ={" "}
                {num(pilot.seconds - m.time)} {t("interval")}
              </p>
            )}
            <button
              className="ui-button"
              disabled={offline}
              onClick={() => setRecording(true)}
            >
              {t("record")}
            </button>
          </Section>
          <Section title={t("sensitivity")} subtitle={t("vary")}>
            <label className="plan-inline-label">
              {t("additional")}
              <select value={key} onChange={(e) => select(e.target.value)}>
                {seed
                  .filter(
                    (a) =>
                      /^(base\.|weight\.|lead\.|life\.|weekend$|takeawayShare$|profile\.|tolerance\.|madMultiplier$)/.test(
                        a.key,
                      ) && a.min !== a.max,
                  )
                  .map((a) => (
                    <option key={a.key} value={a.key}>
                      {assumption(a.key).title}
                    </option>
                  ))}
              </select>
            </label>
            <DataTable
              label={t("sensitivity")}
              columns={[t("assumption"), "−25 %", "+25 %"]}
            >
              {sensitivity.map((row) => {
                const info = assumption(row.key);
                return (
                  <tr key={row.key}>
                    <th scope="row">{info.title}</th>
                    {row.results.map((r, i) => (
                      <td key={i}>
                        <strong>{format(r.total)}</strong>
                        <small>
                          {t("trial")} ·{" "}
                          {measure(lang, r.trial, info.sourceUnit, info.unit)}
                        </small>
                        {row.key === "inventoryEventsPerMonth" && (
                          <small>
                            {t("exposure")} · {format(r.inventory)}
                          </small>
                        )}
                        {row.key === "orderTimeTargetSeconds" && (
                          <small>
                            {num(r.time)} {t("interval")}
                          </small>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </DataTable>
          </Section>
        </div>
      </details>
      {recording && (
        <Modal
          title={t("record")}
          lang={lang}
          help={t("clock")}
          submitLabel={t("save")}
          onClose={() => setRecording(false)}
          onSubmit={async (form) => {
            await actions.registrarTiempoPedido({
              seconds: Number(form.get("seconds")),
            });
          }}
        >
          <label className="adm-field">
            {t("seconds")}
            <input
              type="number"
              name="seconds"
              min="1"
              max="3600"
              step="1"
              required
              autoFocus
            />
          </label>
        </Modal>
      )}
    </div>
  );
}
