import { useEffect, useState } from "react";
import { obtenerEstado } from "../data/api";
import evidence from "../../../docs/evidence/evaluacion-ia.json";
import { dateLabel, number } from "../i18n";
import { metricName } from "../i18n/evaluation";
import { planText, type PlanWord } from "../i18n/plan";
import type { Lang, State } from "../types";
import { type Module } from "./PlanHeadlines";
import { DataTable, Empty, Section } from "./ui";
interface MetricRow {
  module: Module;
  metric: string;
  source: "synthetic" | "official";
  cases: number;
  model: number | null;
  traditional: number | null;
  difference: number | null;
  unit: string;
}
const mapRows: [PlanWord | "Copiloto", PlanWord, boolean][] = [
  ["demand", "mapDemand", true],
  ["purchases", "mapPurchases", true],
  ["prices", "mapPrices", true],
  ["anomalies", "mapAnomalies", true],
  ["Copiloto", "mapCopilot", true],
  ["inventory", "mapInventory", false],
  ["costs", "mapCosts", false],
  ["routing", "mapRouting", false],
  ["states", "mapStates", false],
];
export function PlanEvidence({ lang }: { lang: Lang }) {
  const t = planText(lang);
  const rows = evidence.rows as MetricRow[];
  const metric = (v: number | null, unit: string) => {
    if (v === null) return "—";
    const units: Record<string, string> = {
      unid: t("units"),
      casos: t("cases").toLowerCase(),
      platos: lang === "es" ? "platos" : "dishes",
      count: "",
      pp: "pp",
    };
    const formatted = new Intl.NumberFormat(lang === "es" ? "es-BO" : "en-US", {
      maximumFractionDigits: 15,
    }).format(v);
    return unit === "Bs"
      ? "Bs " + formatted
      : formatted + " " + (units[unit] ?? unit);
  };
  return (
    <>
      <Section title={t("comparison")} subtitle={t("compareIntro")}>
        <DataTable
          label={t("comparison")}
          columns={[
            t("model"),
            t("metric"),
            t("from"),
            t("cases"),
            t("ai"),
            t("baseline"),
            t("diff"),
          ]}
        >
          {rows.map((r, i) => (
            <tr key={[r.module, r.metric, r.source, i].join("-")}>
              <th scope="row">{t(r.module)}</th>
              <td>{metricName(lang, r.metric)}</td>
              <td>
                <span className="adm-chip is-amber">
                  {t(r.source === "synthetic" ? "synthetic" : "official")}
                </span>
              </td>
              <td>{number(lang, r.cases)}</td>
              <td>{metric(r.model, r.unit)}</td>
              <td>
                {r.traditional === null
                  ? t("na")
                  : metric(r.traditional, r.unit)}
              </td>
              <td>{metric(r.difference, r.unit === "%" ? "pp" : r.unit)}</td>
            </tr>
          ))}
        </DataTable>
        <p className="adm-note">{t("evaluationLimits")}</p>
      </Section>
      <Section title={t("map")}>
        <DataTable
          label={t("map")}
          columns={[t("mapComponent"), t("model"), t("mapDecision")]}
        >
          {mapRows.map(([component, reason, ai]) => (
            <tr key={component}>
              <th scope="row">
                {component === "Copiloto"
                  ? lang === "es"
                    ? "Copiloto"
                    : "Copilot"
                  : t(component)}
              </th>
              <td>{t(ai ? "ai" : "deterministic")}</td>
              <td className="plan-prose">{t(reason)}</td>
            </tr>
          ))}
        </DataTable>
      </Section>
    </>
  );
}
const validationTranslations: Record<string, [string, string]> = {
  verified: ["Verificado", "Verified"],
  ok: ["Verificado", "Verified"],
  pendiente: ["Pendiente", "Pending"],
  invalid_output: ["Respuesta rechazada", "Response rejected"],
  no_key: ["Sin clave", "Missing key"],
  credits: ["Sin créditos", "Insufficient credit"],
  provider_error: ["Error del proveedor", "Provider error"],
  rate_limit: ["Límite de consultas", "Rate limit"],
  timeout: ["Tiempo agotado", "Timeout"],
  unavailable: ["Proveedor no disponible", "Provider unavailable"],
};
const validationLabel = (lang: Lang, code: string) =>
  validationTranslations[code]?.[lang === "es" ? 0 : 1] ?? code;
export function UsageLog({
  state,
  lang,
  offline,
}: {
  state: State;
  lang: Lang;
  offline: boolean;
}) {
  const t = planText(lang);
  const [rows, setRows] = useState(state.copilotUsage ?? []);
  useEffect(() => {
    let mounted = true;
    setRows(state.copilotUsage ?? []);
    if (!offline)
      void obtenerEstado()
        .then((snapshot) => {
          if (mounted) setRows(snapshot.copilotUsage ?? []);
        })
        .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [state, offline]);
  return (
    <Section title={t("usage")}>
      {rows.length ? (
        <DataTable
          label={t("usage")}
          columns={[
            t("date"),
            t("model"),
            t("tokensIn"),
            t("tokensOut"),
            t("cost"),
            t("latency"),
            t("validator"),
          ]}
        >
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                {dateLabel(lang, r.createdAt)}
                <small>{dateLabel(lang, r.createdAt, true)}</small>
              </th>
              <td>{r.model ?? "—"}</td>
              <td>
                {r.inputTokens === null ? "—" : number(lang, r.inputTokens)}
              </td>
              <td>
                {r.outputTokens === null ? "—" : number(lang, r.outputTokens)}
              </td>
              <td>
                {r.cost === null
                  ? "—"
                  : new Intl.NumberFormat(lang === "es" ? "es-BO" : "en-US", {
                      maximumFractionDigits: 12,
                    }).format(r.cost)}
              </td>
              <td>{r.latencyMs === null ? "—" : number(lang, r.latencyMs)}</td>
              <td>{validationLabel(lang, r.validation)}</td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <Empty>{t("emptyUsage")}</Empty>
      )}
    </Section>
  );
}
