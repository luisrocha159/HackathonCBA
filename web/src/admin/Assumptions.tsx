import { useMemo, useState } from "react";
import { Pencil, Search } from "lucide-react";
import { buildPlan } from "../ai/plan";
import { dateLabel, itemName, measure } from "../i18n";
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
        {t("original")} · {measure(lang, row.value, row.unit, info.unit)}　
        {t("rangeAllowed")} · {measure(lang, row.min, row.unit, info.unit)} –{" "}
        {measure(lang, row.max, row.unit, info.unit)}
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
              <td>{measure(lang, i.previous, i.unit)}</td>
              <td>{measure(lang, i.value, i.unit)}</td>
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
const settingsGroups = [
  "demand",
  "purchases",
  "prices",
  "anomalies",
  "impact",
  "chefcitoQueries",
] as const;
type SettingsGroup = (typeof settingsGroups)[number];

function settingsGroup(key: string): SettingsGroup {
  const prefix = key.split(".")[0];
  if (["base", "weight", "profile", "weekend"].includes(prefix))
    return "demand";
  if (["life", "lead", "takeawayShare"].includes(prefix)) return "purchases";
  if (prefix.startsWith("elasticity") || prefix === "maxIncrease")
    return "prices";
  if (
    ["tolerance", "madMultiplier", "inventoryEventsPerMonth"].includes(prefix)
  )
    return "anomalies";
  return prefix === "queriesPerDay" ? "chefcitoQueries" : "impact";
}

const searchable = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

export function Assumptions(props: PageProps & { plan: Plan }) {
  const { state, lang } = props,
    t = planText(lang);
  const [selected, setSelected] = useState<Assumption | null>(null);
  const [query, setQuery] = useState("");
  const search = searchable(query.trim());
  const rows = (state.assumptions ?? [])
    .map((row) => ({
      row,
      group: settingsGroup(row.key),
      info: assumptionCopy(lang, row, state),
    }))
    .filter(({ row, group, info }) =>
      searchable(
        [row.key, t(group), info.title, info.reason].join(" "),
      ).includes(search),
    );
  return (
    <>
      <Section
        title={t("businessSettings")}
        subtitle={t("sensitivityHelp")}
        tools={
          <label className="plan-settings-search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label={t("searchSettings")}
              placeholder={t("searchSettings")}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        }
      >
        {rows.length ? (
          settingsGroups.map((group) => {
            const items = rows.filter((item) => item.group === group);
            if (!items.length) return null;
            return (
              <div className="plan-settings-group" key={group}>
                <h3>{t(group)}</h3>
                <ul>
                  {items.map(({ row, info }) => (
                    <li className="plan-setting-row" key={row.key}>
                      <div>
                        <strong>{info.title}</strong>
                        <p>{info.reason}</p>
                        <small>
                          {t("changed")} · {dateLabel(lang, row.changedAt)} ·{" "}
                          {dateLabel(lang, row.changedAt, true)}
                        </small>
                      </div>
                      <div className="plan-setting-value">
                        <b>{measure(lang, row.value, row.unit, info.unit)}</b>
                        <span className="status-chip is-amber">
                          {t(
                            row.origin === "supuesto"
                              ? "assumption"
                              : "official",
                          )}
                        </span>
                        <button
                          className="ui-button"
                          data-testid={"ai-assumption-" + row.key}
                          onClick={() => setSelected(row)}
                        >
                          <Pencil aria-hidden="true" />
                          {t("edit")}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        ) : (
          <Empty>{t(query ? "noMatchingSettings" : "missing")}</Empty>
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
