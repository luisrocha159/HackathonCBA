import benchmark from "../../../docs/evidence/copiloto-modelos.json";
import { parameters } from "../ai/model-state";
import { number, reportedUsd } from "../i18n";
import { operatingText } from "../i18n/operatingCost";
import type { Lang, State } from "../types";
import { DataTable, Section } from "./ui";

const deepseek = benchmark.models.find(
  (group) => group.model === "deepseek/deepseek-v4.1-flash",
);
const costs =
  deepseek?.runs.flatMap((run) =>
    typeof run.usd === "number" ? [run.usd] : [],
  ) ?? [];
const meanUsd = costs.length
  ? costs.reduce((sum, usd) => sum + usd, 0) / costs.length
  : null;
const supabaseMonthly = 25;
const vercelMonthly = 20;

export function OperatingCost({ state, lang }: { state: State; lang: Lang }) {
  const t = operatingText(lang);
  const daily = parameters(state)("queriesPerDay");
  const usd = (value: number | null, precision = 2) =>
    value === null ? "—" : "USD " + number(lang, value, 0, precision);

  const estimates = [1, 5].map((locations) => {
    const queries = daily * 30 * locations;
    const modelCost =
      queries === 0 ? 0 : meanUsd === null ? null : queries * meanUsd;
    return {
      locations,
      queries,
      modelCost,
      total:
        modelCost === null ? null : modelCost + supabaseMonthly + vercelMonthly,
    };
  });
  return (
    <Section title={t("title")} subtitle={t("monthly")}>
      <div className="plan-detail-body" data-testid="operating-cost">
        <div className="plan-result">
          <strong data-testid="chefcito-monthly-budget">
            {usd(estimates[0].total)}
          </strong>
          <span>{t("oneLocation")}</span>
        </div>
        <details className="plan-disclosure">
          <summary>{t("budgetDetails")}</summary>
          <div className="plan-detail-body">
            <dl className="plan-measures">
              <div>
                <dt>{t("measured")}</dt>
                <dd>
                  {meanUsd === null ? "—" : "USD " + reportedUsd(lang, meanUsd)}
                </dd>
                <dd>
                  <small>
                    {costs.length}/{deepseek?.cases ?? 0} {t("sample")}
                  </small>
                </dd>
              </div>
              <div>
                <dt>{t("daily")}</dt>
                <dd>{number(lang, daily, 0, 1)}</dd>
                <dd>
                  <small>{t("assumption")}</small>
                </dd>
              </div>
            </dl>
            <p>
              <strong>OpenRouter</strong> · {t("formula")}
            </p>
            <DataTable
              label={t("title")}
              columns={[
                t("locations"),
                t("volume"),
                "OpenRouter",
                "Supabase Pro",
                "Vercel Pro",
                t("monthlyTotal"),
              ]}
            >
              {estimates.map(({ locations, queries, modelCost, total }) => (
                <tr key={locations}>
                  <th scope="row">{locations}</th>
                  <td>{number(lang, queries, 0, 1)}</td>
                  <td>{usd(modelCost, 4)}</td>
                  <td>{usd(supabaseMonthly)}</td>
                  <td>{usd(vercelMonthly)}</td>
                  <td>
                    <strong>{usd(total)}</strong>
                  </td>
                </tr>
              ))}
            </DataTable>
            <p>{t("basis")}</p>
            <p>{t("shared")}</p>
            <details className="plan-detail">
              <summary>{t("plans")}</summary>
              <div className="plan-detail-body">
                <p>
                  {t("supabase")}{" "}
                  <a
                    className="ui-button ui-text"
                    href="https://supabase.com/pricing"
                  >
                    Supabase
                  </a>
                </p>
                <p>
                  {t("vercel")}{" "}
                  <a
                    className="ui-button ui-text"
                    href="https://vercel.com/docs/plans/pro-plan"
                  >
                    Vercel Pro
                  </a>{" "}
                  ·{" "}
                  <a
                    className="ui-button ui-text"
                    href="https://vercel.com/legal/terms"
                  >
                    {t("terms")}
                  </a>
                </p>
              </div>
            </details>
          </div>
        </details>
      </div>
    </Section>
  );
}
