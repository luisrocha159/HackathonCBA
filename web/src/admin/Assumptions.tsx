import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { buildPlan } from "../ai/plan";
import { dateLabel, itemName, number } from "../i18n";
import { planText } from "../i18n/plan";
import { assumptionCopy } from "../i18n/assumptions";
import type { Assumption, Lang, State } from "../types";
import type { PageProps } from "./settings";
import type { Plan } from "./PlanHeadlines";
import { DataTable, Empty, Modal, Section } from "./ui";

function differences(before: Plan, after: Plan, state: State, lang: Lang) {
  const t = planText(lang);
  const values = (p: Plan) => [
    ...p.demand.products.flatMap((v) => [
      {
        key: "rest" + v.id,
        subject: itemName(lang, v.id, v.name),
        measure: t("remainder"),
        value: v.remaining.mean,
        unit: t("units"),
      },
      {
        key: "next" + v.id,
        subject: itemName(lang, v.id, v.name),
        measure: t("tomorrow"),
        value: v.next.mean,
        unit: t("units"),
      },
    ]),
    ...p.purchases.items.map((i) => ({
      key: "buy" + i.id,
      subject: itemName(lang, i.id, i.name),
      measure: t("purchases"),
      value: i.recommended,
      unit: i.unit === "unid" ? t("units") : i.unit,
    })),
    ...p.prices.flatMap((i) => [
      {
        key: "price" + i.id,
        subject: itemName(lang, i.id, i.name),
        measure: t("prices"),
        value: i.recommended.price,
        unit: "Bs",
      },
      {
        key: "profit" + i.id,
        subject: itemName(lang, i.id, i.name),
        measure: t("profit"),
        value: i.recommended.profit,
        unit: "Bs",
      },
      {
        key: "low" + i.id,
        subject: itemName(lang, i.id, i.name),
        measure: t("lowerProfit"),
        value: i.recommended.profitLow,
        unit: "Bs",
      },
      {
        key: "high" + i.id,
        subject: itemName(lang, i.id, i.name),
        measure: t("upperProfit"),
        value: i.recommended.profitHigh,
        unit: "Bs",
      },
    ]),
    ...p.anomalies.map((a) => ({
      key: a.id,
      subject: itemName(
        lang,
        a.ingredientId,
        state.ingredients.find((i) => i.id === a.ingredientId)?.name ??
          a.ingredientId,
      ),
      measure: t("anomalies"),
      value: Number(a.flagged),
      unit: t("alerts"),
    })),
  ];
  const prior = new Map(values(before).map((i) => [i.key, i.value]));
  return values(after)
    .map((i) => ({ ...i, previous: prior.get(i.key) ?? 0 }))
    .filter((i) => Math.abs(i.previous - i.value) >= 0.001);
}
function Simulator({
  row,
  state,
  lang,
  actions,
  offline,
  onClose,
  plan,
}: PageProps & { row: Assumption; plan: Plan; onClose: () => void }) {
  const t = planText(lang),
    info = assumptionCopy(lang, row, state);
  const [draft, setDraft] = useState(String(row.value));
  const [version] = useState(state.version);
  const value = Number(draft);
  const lookup = (key: string) =>
    key === row.key
      ? value
      : (state.assumptions.find((a) => a.key === key)?.value ?? 0);
  const hour = Number(row.key.split(".")[1]);
  const profileOK =
    !row.key.startsWith("profile.") ||
    ((hour === 0 || value >= lookup("profile." + (hour - 1))) &&
      (hour === 23 || value <= lookup("profile." + (hour + 1))));
  const stepOK =
    !/^(lead\.|life\.|maxIncrease$)/.test(row.key) || Number.isInteger(value);
  const valid =
    draft.trim() !== "" &&
    Number.isFinite(value) &&
    value >= row.min &&
    value <= row.max &&
    profileOK &&
    stepOK &&
    lookup("elasticityLow") <= lookup("elasticity") &&
    lookup("elasticity") <= lookup("elasticityHigh");
  const changed = useMemo(() => {
    if (!valid || value === row.value) return [];
    const rows = state.assumptions.map((a) =>
      a.key === row.key ? { ...a, value } : a,
    );
    return differences(
      plan,
      buildPlan({ ...state, assumptions: rows }, plan.asOf),
      state,
      lang,
    );
  }, [lang, plan, row, state, valid, value]);
  return (
    <Modal
      lang={lang}
      title={info.title}
      help={t("sensitivityHelp")}
      submitLabel={t("apply")}
      onClose={onClose}
      submitDisabled={!valid || value === row.value || offline}
      onSubmit={async () => {
        await actions.editarSupuesto({ key: row.key, value, version });
      }}
    >
      <p>
        <b>{t("assumption")} · </b>
        {info.reason}
      </p>
      <label className="adm-field">
        {t("trial")} · {info.unit}
        <input
          type="number"
          name="value"
          step="any"
          required
          min={row.min}
          max={row.max}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          data-testid="ai-assumption-value"
        />
      </label>
      <small>
        {t("original")} · {number(lang, row.value, 2)}　{t("rangeAllowed")} ·{" "}
        {number(lang, row.min, 2)} – {number(lang, row.max, 2)}
      </small>
      <h3>{t("sensitivity")}</h3>
      {!valid ? (
        <p role="alert">{t("invalid")}</p>
      ) : changed.length ? (
        <DataTable
          label={t("sensitivity")}
          columns={[t("item"), t("metric"), t("original"), t("trial")]}
        >
          {changed.map((i) => (
            <tr key={i.key}>
              <th scope="row">{i.subject}</th>
              <td>{i.measure}</td>
              <td>
                {number(lang, i.previous, 2)} {i.unit}
              </td>
              <td>
                {number(lang, i.value, 2)} {i.unit}
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <p>{t("noChange")}</p>
      )}
      <p>{t("saveHelp")}</p>
    </Modal>
  );
}
export function Assumptions(props: PageProps & { plan: Plan }) {
  const { state, lang } = props,
    t = planText(lang);
  const [selected, setSelected] = useState<Assumption | null>(null);
  const rows = state.assumptions ?? [];
  return (
    <>
      <Section title={t("assumptions")} subtitle={t("sensitivityHelp")}>
        {rows.length ? (
          <DataTable
            label={t("assumptions")}
            columns={[
              t("assumption"),
              t("value"),
              t("why"),
              t("changed"),
              t("simulate"),
            ]}
          >
            {rows.map((a) => {
              const info = assumptionCopy(lang, a, state);
              return (
                <tr key={a.key}>
                  <th scope="row">
                    {info.title}
                    <small>{a.key}</small>
                    <span className="adm-chip is-amber">
                      {t(a.origin === "supuesto" ? "assumption" : "official")}
                    </span>
                  </th>
                  <td>
                    {number(lang, a.value, Number.isInteger(a.value) ? 0 : 2)}{" "}
                    {info.unit}
                  </td>
                  <td className="plan-prose">{info.reason}</td>
                  <td>
                    {dateLabel(lang, a.changedAt)}
                    <small>{dateLabel(lang, a.changedAt, true)}</small>
                  </td>
                  <td>
                    <button
                      className="adm-btn"
                      data-testid={"ai-assumption-" + a.key}
                      onClick={() => setSelected(a)}
                    >
                      <Pencil size={15} />
                      {t("edit")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <Empty>{t("missing")}</Empty>
        )}
      </Section>
      {selected && (
        <Simulator
          {...props}
          row={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
