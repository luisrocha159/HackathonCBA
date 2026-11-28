import benchmark from "../../../docs/evidence/copiloto-modelos.json";
import { parameters } from "../ai/model-state";
import { number } from "../i18n";
import { operatingText } from "../i18n/operatingCost";
import type { Lang, State } from "../types";
import { DataTable, Section } from "./ui";

const glm = benchmark.models.find(
  (group) => group.model === "z-ai/glm-5.3-flash",
);
const costs =
  glm?.runs.flatMap((run) => (typeof run.usd === "number" ? [run.usd] : [])) ??
  [];
const meanUsd = costs.length
  ? costs.reduce((sum, usd) => sum + usd, 0) / costs.length
  : null;
const supabaseMonthly = 25;
const vercelMonthly = 20;

export function OperatingCost({ state, lang }: { state: State; lang: Lang }) {
  const t = operatingText(lang);
  const daily = parameters(state)("queriesPerDay");
  const usd = (value: number | null, digits = 2) =>
    value === null ? "—" : "USD " + number(lang, value, digits);

  return (
    <Section title={t("title")} subtitle={t("monthly")}>
      <div className="plan-detail-body" data-testid="operating-cost">
        <dl className="plan-measures">
          <div>
            <dt>{t("measured")}</dt>
            <dd>{usd(meanUsd, 8)}</dd>
            <dd>
              <small>
                {costs.length}/{glm?.cases ?? 0} {t("sample")}
              </small>
            </dd>
          </div>
          <div>
            <dt>{t("daily")}</dt>
            <dd>{number(lang, daily)}</dd>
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
          {[1, 5].map((locations) => {
            const queries = daily * 30 * locations;
            const modelCost =
              queries === 0 ? 0 : meanUsd === null ? null : queries * meanUsd;
            return (
              <tr key={locations}>
                <th scope="row">{locations}</th>
                <td>{number(lang, queries)}</td>
                <td>{usd(modelCost, 4)}</td>
                <td>{usd(supabaseMonthly)}</td>
                <td>{usd(vercelMonthly)}</td>
                <td>
                  <strong>
                    {usd(
                      modelCost === null
                        ? null
                        : modelCost + supabaseMonthly + vercelMonthly,
                    )}
                  </strong>
                </td>
              </tr>
            );
          })}
        </DataTable>
        <p>
          {(glm?.cases ?? 0) < 10 && t("samplePrior") + " "}
          {t("basis")}
        </p>
        <p>{t("shared")}</p>
        <details className="plan-detail">
          <summary>{t("plans")}</summary>
          <div className="plan-detail-body">
            <p>
              {t("supabase")}{" "}
              <a className="adm-link" href="https://supabase.com/pricing">
                Supabase
              </a>
            </p>
            <p>
              {t("vercel")}{" "}
              <a
                className="adm-link"
                href="https://vercel.com/docs/plans/pro-plan"
              >
                Vercel Pro
              </a>{" "}
              ·{" "}
              <a className="adm-link" href="https://vercel.com/legal/terms">
                {t("terms")}
              </a>
            </p>
          </div>
        </details>
      </div>
    </Section>
  );
}
