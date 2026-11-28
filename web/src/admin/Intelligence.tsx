import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, CheckCircle2, Plus, X } from "lucide-react";
import { buildPlan } from "../ai/plan";
import { Copilot } from "../copilot/Copilot";
import type { PlanRecommendation } from "../data/api";
import {
  cash,
  dateLabel,
  itemName,
  number,
  pct,
  percentagePoints,
  quantity,
  term,
  translator,
} from "../i18n";
import { planText, type PlanWord } from "../i18n/plan";
import { Impact } from "./Impact";
import { Assumptions } from "./Assumptions";
import {
  AnomalyDetails,
  DemandDetails,
  PriceDetails,
  PurchaseDetails,
} from "./PlanDetails";
import {
  headlineDisplay,
  headlineValues,
  icons,
  modules,
  type Module,
} from "./PlanHeadlines";
import { PurchaseReview, type Decision } from "./PurchaseReview";
import type { PageProps } from "./settings";
import { DataTable, Heading, Modal, ReasonField, Section } from "./ui";
import "./plan.css";

type Review = {
  id?: number;
  module: Module;
  decision: Decision;
  detail: string;
  help: string;
  payload?: PlanRecommendation;
  priceChanged?: boolean;
};
const traditional = {
  demand: "repeat",
  purchases: "minimum",
  prices: "passThrough",
  anomalies: "tenPercent",
} as const;
const assumptions = {
  demand: "assumptionsDemand",
  purchases: "assumptionsPurchases",
  prices: "assumptionsPrices",
  anomalies: "assumptionsAnomalies",
} as const;
const moduleName = {
  demanda: "demand",
  compras: "purchases",
  precios: "prices",
  anomalías: "anomalies",
} as const;
const tabs = ["plan", "assumptions", "impact"] as const;
type Tab = (typeof tabs)[number];

const tabLabels = {
  plan: "plan",
  assumptions: "businessSettings",
  impact: "impact",
} as const;
const tabDescriptions = {
  plan: "tabToday",
  assumptions: "tabSettings",
  impact: "tabSavings",
} as const;

const confirmationMessages = {
  demand: "preparationApproved",
  purchases: "purchaseCreated",
  prices: "priceApproved",
  anomalies: "differenceRecorded",
} as const satisfies Record<Module, PlanWord>;

const confirmationLinks = {
  demand: null,
  purchases: { href: "#inventory/purchases", label: "viewPurchases" },
  prices: { href: "#costs", label: "viewCosts" },
  anomalies: { href: "#inventory/moves", label: "viewMovements" },
} as const;

function DecisionForm({
  review,
  lang,
  actions,
  onClose,
  onConfirmed,
}: Pick<PageProps, "lang" | "actions"> & {
  review: Review;
  onClose: () => void;
  onConfirmed: (module: Module) => void;
}) {
  const t = translator(lang),
    text = planText(lang);
  const savedId = useRef(review.id);
  const approve = review.decision === "Aprobada";
  const showsConfirmation =
    approve &&
    (review.module === "demand" ||
      review.module === "purchases" ||
      review.priceChanged === true);
  return (
    <Modal
      lang={lang}
      title={t(approve ? "approve" : "reject") + " · " + text(review.module)}
      help={review.help}
      danger={!approve}
      onClose={onClose}
      notifySaved={!showsConfirmation}
      submitLabel={
        review.module === "purchases" && approve
          ? t("approveGo")
          : t(approve ? "approve" : "reject")
      }
      onSubmit={async (form) => {
        if (!savedId.current && review.payload)
          savedId.current = (await actions.guardarDecision(review.payload)).id;
        const id = savedId.current;
        if (!id) throw new Error(t("failure"));
        const reason = String(form.get("reason"));
        if (approve && review.module === "prices")
          await actions.cambiarPrecioVenta({ id, reason });
        else
          await actions.revisarRecomendacion({
            id,
            decision: review.decision,
            reason,
          });
        if (showsConfirmation) onConfirmed(review.module);
      }}
    >
      <p>
        <b>{review.detail}</b>
      </p>
      <ReasonField lang={lang} />
    </Modal>
  );
}
function CountForm({
  state,
  lang,
  actions,
  onClose,
  onRecorded,
}: PageProps & { onClose: () => void; onRecorded: (id: number) => void }) {
  const t = planText(lang),
    [version] = useState(state.version),
    [id, setId] = useState("INS-01");
  const ingredient = state.ingredients.find((i) => i.id === id)!;
  return (
    <Modal
      lang={lang}
      title={t("count")}
      help={t("countHelp")}
      submitLabel={t("count")}
      onClose={onClose}
      notifySaved={false}
      onSubmit={async (form) => {
        const r = await actions.registrarConteo({
          ingredientId: id,
          physical: Number(form.get("quantity")),
          version,
        });
        onRecorded(r.id);
      }}
    >
      <label className="adm-field">
        {t("ingredient")}
        <select
          name="ingredientId"
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          {state.ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {itemName(lang, i.id, i.name)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {t("book")} · {quantity(lang, ingredient.stock, ingredient.unit)}
      </p>
      <label className="adm-field">
        {t("physical")} (
        {ingredient.unit === "unid" ? t("units") : ingredient.unit})
        <input
          name="quantity"
          type="number"
          min="0"
          max="10000000"
          step="1"
          required
        />
      </label>
    </Modal>
  );
}
function goToPlanCard(module: Module) {
  const card = document.getElementById("plan-card-" + module);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: "start" });
}

const questions = {
  demand: "demandQuestion",
  purchases: "purchaseQuestion",
  prices: "priceQuestion",
  anomalies: "anomalyQuestion",
} as const;
const signals = {
  demand: "prepareSignal",
  purchases: "purchaseSignal",
  prices: "priceSignal",
  anomalies: "reviewSignal",
} as const;
type Signal = "needsDecision" | "informational" | "allClear";

function PlanOverview({
  lang,
  values,
  states,
  asOf,
}: {
  lang: PageProps["lang"];
  values: Record<Module, string>;
  states: Record<Module, Signal>;
  asOf: string;
}) {
  const t = planText(lang);
  return (
    <Section title={t("todayQuestion")} className="plan-quick">
      <ul className="plan-quick-grid">
        {modules.map((module) => {
          const Icon = icons[module];
          const status = states[module];
          return (
            <li key={module}>
              <button
                type="button"
                className="ui-button plan-quick-button"
                onClick={() => goToPlanCard(module)}
              >
                <Icon aria-hidden="true" />
                <span>{t(signals[module])}</span>
                <ArrowRight aria-hidden="true" />
                <strong>{values[module]}</strong>
                <small data-signal={status}>{t(status)}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="plan-cutoff">
        {t("latestData")}{" "}
        <time dateTime={asOf}>{dateLabel(lang, asOf, true)}</time>{" "}
        {t("latestDataHelp")}
      </p>
    </Section>
  );
}

function ModuleCard({
  module,
  lang,
  headline,
  why,
  baseline,
  confirmed,
  note,
  status,
  detail,
  children,
}: {
  module: Module;
  lang: PageProps["lang"];
  headline: string;
  why: string;
  baseline: string;
  confirmed: boolean;
  note?: ReactNode;
  status: string;
  detail: ReactNode;
  children: ReactNode;
}) {
  const t = planText(lang),
    Icon = icons[module];
  const link = confirmationLinks[module];
  const tone =
    status === "Aprobada"
      ? " is-green"
      : status === "Pendiente" || status === "Rechazada"
        ? " is-amber"
        : "";
  return (
    <article
      className="plan-card"
      id={"plan-card-" + module}
      tabIndex={-1}
      data-testid={"ai-card-" + module}
    >
      <header>
        <span className="plan-icon">
          <Icon size={22} aria-hidden="true" />
        </span>
        <h2>{t(questions[module])}</h2>
      </header>
      <div className="plan-result plan-recommendation">
        <span>{t("planAdvice")}</span>
        <strong data-testid={"ai-headline-" + module}>{headline}</strong>
      </div>
      <p className="plan-rule" data-testid="ai-usual-rule">
        {t("usualRule")} <strong>{baseline}</strong>
      </p>
      <p className="plan-why">{why}</p>
      {note}
      <div className="plan-actions">
        <span className={"status-chip plan-decision-state" + tone}>
          {status ? term(lang, status) : t("allClear")}
        </span>
        {children}
      </div>
      <div
        className={"plan-action-status" + (confirmed ? " adm-notice" : "")}
        data-testid={confirmed ? "ai-action-confirmation" : undefined}
        role="status"
      >
        {confirmed && (
          <>
            <span>
              <CheckCircle2 size={17} aria-hidden="true" />
              {t(confirmationMessages[module])}
            </span>
            {link && (
              <a className="ui-button ui-text" href={link.href}>
                {t(link.label)} <ArrowRight size={16} aria-hidden="true" />
              </a>
            )}
          </>
        )}
      </div>
      <details className="plan-detail" data-testid={"ai-detail-" + module}>
        <summary>{t("showMath")}</summary>
        <div className="plan-detail-body">
          {detail}
          <p>{t(traditional[module])}</p>
          <p>
            <b>{t("assumptions")}</b> · {t(assumptions[module])}
          </p>
        </div>
      </details>
    </article>
  );
}
function DecisionButtons({
  module,
  lang,
  disabled,
  onDecide,
}: {
  module: Module;
  lang: PageProps["lang"];
  disabled: boolean;
  onDecide: (v: Decision) => void;
}) {
  const t = translator(lang),
    name = planText(lang)(module);
  return (
    <div className="adm-buttons plan-decide">
      {(["Aprobada", "Rechazada"] as const).map((d) => {
        const approve = d === "Aprobada",
          text = t(approve ? "approve" : "reject");
        return (
          <button
            className={approve ? "ui-button ui-primary" : "ui-button ui-reject"}
            key={d}
            aria-label={text + " · " + name}
            data-testid={
              "ai-" + (approve ? "approve" : "reject") + "-" + module
            }
            disabled={disabled}
            onClick={() => onDecide(d)}
          >
            {approve ? <Check size={16} /> : <X size={16} />} {text}
          </button>
        );
      })}
    </div>
  );
}
export function Intelligence(props: PageProps) {
  const { state, lang, offline } = props,
    t = planText(lang),
    legacy = translator(lang);
  const [tab, setTab] = useState<Tab>("plan");
  const [review, setReview] = useState<Review | null>(null),
    [countOpen, setCountOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Module | null>(null);
  const [productId, setProductId] = useState("PROD-01"),
    [anomalyId, setAnomalyId] = useState("");
  const plan = useMemo(() => buildPlan(state), [state]);
  const values = useMemo(() => headlineValues(plan, state), [plan, state]);
  const display = headlineDisplay(values, lang);
  const price = plan.prices.find((p) => p.id === productId) ?? plan.prices[0];
  const anomaly =
    plan.anomalies.find((a) => a.id === anomalyId) ??
    plan.anomalies.find((a) => a.flagged && a.status === "Pendiente") ??
    plan.anomalies[0];
  const waste = anomaly?.wasteId ?? undefined;
  const classic = plan.demand.products.find((p) => p.id === "PROD-01"),
    beef = plan.purchases.items.find((i) => i.id === "INS-01");
  const baselineDay = plan.demand.dates.at(-1);
  const partialBaseline =
    plan.demand.fraction < 1 &&
    baselineDay === "2026-11-27" &&
    state.orders.some((o) => o.businessDay === baselineDay && o.historical);
  const records = state.recommendations.filter(
    (r) => r.businessDay === state.businessDay,
  );
  const latest = [...records].sort((a, b) => b.id - a.id);
  const purchaseRecord =
    latest.find((r) => r.type === "compras" && r.status === "Pendiente") ??
    latest.find((r) => r.type === "compras");
  const priceRecord = latest.find(
    (r) =>
      r.type === "precios" && r.data.productId === (price?.id ?? productId),
  );
  const demandRecord = latest.find((r) => r.type === "demanda");
  const anomalyRecord =
    anomaly &&
    latest.find(
      (r) =>
        r.type === "anomalías" &&
        (anomaly.countId
          ? r.data.countId === anomaly.countId
          : Boolean(waste) && r.data.wasteId === waste),
    );
  const buyNeeded = plan.purchases.items.some((row) => row.recommended > 0);
  const reviewNeeded = plan.anomalies.some(
    (row) =>
      row.flagged && row.status !== "Aprobada" && row.status !== "Rechazada",
  );
  const planSignals: Record<Module, Signal> = {
    demand:
      demandRecord?.status === "Pendiente" ? "needsDecision" : "informational",
    purchases:
      buyNeeded || purchaseRecord?.status === "Pendiente"
        ? "needsDecision"
        : "allClear",
    prices:
      price &&
      price.recommended.price !== price.currentPrice &&
      priceRecord?.status !== "Rechazada"
        ? "needsDecision"
        : "allClear",
    anomalies: reviewNeeded ? "needsDecision" : "allClear",
  };
  const decisionStatus = {
    demand: demandRecord?.status ?? "Pendiente",
    purchases: purchaseRecord?.status ?? (buyNeeded ? "Pendiente" : ""),
    prices: priceRecord?.status ?? (price ? "Pendiente" : ""),
    anomalies:
      anomalyRecord?.status ??
      (anomaly?.status || (anomaly?.flagged ? "Pendiente" : "")),
  };

  const labelAnomaly = (a: (typeof plan.anomalies)[number]) => {
    const i = state.ingredients.find((i) => i.id === a.ingredientId)!;
    return (
      itemName(lang, i.id, i.name) +
      " · " +
      t(a.kind === "count" ? "counted" : "waste") +
      " · " +
      quantity(lang, a.difference, i.unit) +
      (a.countId ? " #" + a.countId : "")
    );
  };
  function decide(module: Exclude<Module, "purchases">, decision: Decision) {
    let payload: PlanRecommendation, detail: string, help: PlanWord;
    if (module === "prices" && price) {
      payload = {
        type: "precios",
        version: state.version,
        productId: price.id,
        newPrice: price.recommended.price,
        analysis: price,
      };
      detail =
        itemName(lang, price.id, price.name) +
        " · " +
        cash(lang, price.currentPrice) +
        " → " +
        cash(lang, price.recommended.price);
      help = "priceReview";
    } else if (module === "anomalies" && anomaly) {
      payload = {
        type: "anomalías",
        version: state.version,
        ...(anomaly.countId
          ? { countId: anomaly.countId }
          : { wasteId: waste }),
        analysis: anomaly,
      };
      detail = labelAnomaly(anomaly);
      help = anomaly.kind === "count" ? "adjustReview" : "wasteReview";
    } else if (module === "demand") {
      payload = {
        type: "demanda",
        version: state.version,
        analysis: plan.demand,
      };
      detail = t("nextClassic") + " · " + display.demand;
      help = "demandReview";
    } else return;
    openReview({
      module,
      decision,
      payload,
      detail,
      help: decision === "Rechazada" ? legacy("rejectInfo") : t(help),
      priceChanged:
        module === "prices" &&
        price !== undefined &&
        price.recommended.price !== price.currentPrice,
    });
  }
  function openReview(next: Review) {
    setConfirmation(null);
    setReview(next);
  }
  const edit = () => setTab("assumptions");
  return (
    <>
      <Heading title={t("plan")} description={t("intro")} />
      <nav className="adm-tabs plan-tabs" aria-label={t("tabLabel")}>
        {tabs.map((v) => (
          <button
            className="ui-button ui-segment"
            aria-current={tab === v ? "page" : undefined}
            key={v}
            data-testid={"ai-tab-" + v}
            onClick={() => setTab(v)}
          >
            {t(tabLabels[v])}
          </button>
        ))}
      </nav>
      <p className="plan-tab-purpose">{t(tabDescriptions[tab])}</p>
      {tab === "assumptions" && <Assumptions {...props} plan={plan} />}
      {tab === "impact" && (
        <Impact {...props} asOf={plan.asOf} onAssumptions={edit} />
      )}
      {tab === "plan" && (
        <div className="plan-day" data-testid="plan-day">
          <div className="plan-overview">
            <Copilot
              state={state}
              lang={lang}
              offline={offline}
              headlines={values}
              onJump={goToPlanCard}
            />
            <PlanOverview
              lang={lang}
              values={display}
              states={planSignals}
              asOf={plan.asOf}
            />
          </div>
          <div className="plan-cards">
            <ModuleCard
              module="demand"
              lang={lang}
              headline={display.demand}
              why={t("whyDemand")}
              baseline={classic ? number(lang, classic.baselineNext) : "—"}
              confirmed={confirmation === "demand"}
              status={decisionStatus.demand}
              note={
                partialBaseline && (
                  <p className="plan-partial">{t("partialOfficialDay")}</p>
                )
              }
              detail={<DemandDetails plan={plan} lang={lang} />}
            >
              <DecisionButtons
                module="demand"
                lang={lang}
                disabled={offline}
                onDecide={(d) => decide("demand", d)}
              />
            </ModuleCard>
            <ModuleCard
              module="purchases"
              lang={lang}
              headline={display.purchases}
              why={t("whyPurchase")}
              baseline={
                beef ? quantity(lang, beef.traditional, beef.unit) : "—"
              }
              confirmed={confirmation === "purchases"}
              status={decisionStatus.purchases}
              detail={<PurchaseDetails data={plan.purchases} lang={lang} />}
            >
              <PurchaseReview
                {...props}
                plan={plan}
                onReview={(id, decision) =>
                  openReview({
                    id,
                    module: "purchases",
                    decision,
                    detail: legacy("proposal") + " #" + id,
                    help: legacy(
                      decision === "Aprobada" ? "approveInfo" : "rejectInfo",
                    ),
                  })
                }
              />
            </ModuleCard>
            <ModuleCard
              module="prices"
              lang={lang}
              headline={
                price ? cash(lang, price.recommended.price) : display.prices
              }
              why={
                price
                  ? itemName(lang, price.id, price.name) + " · " + t("whyPrice")
                  : t("priceUnchanged")
              }
              baseline={
                price ? cash(lang, price.traditional.price) : display.prices
              }
              confirmed={confirmation === "prices"}
              status={decisionStatus.prices}
              detail={
                <>
                  <PriceDetails row={price} lang={lang} />
                  {price && (
                    <>
                      {price.capBinding && (
                        <aside
                          className="plan-hypotheses"
                          data-testid="ai-price-cap"
                        >
                          <b>{t("capDefines")}</b>{" "}
                          {price.uncappedPrice === null
                            ? t("unbounded")
                            : t("withoutCap") +
                              " " +
                              cash(lang, price.uncappedPrice) +
                              "."}
                        </aside>
                      )}
                      <dl className="plan-measures">
                        <div>
                          <dt>{t("recommendedMargin")}</dt>
                          <dd>{pct(lang, price.recommended.margin)}</dd>
                        </div>
                        <div>
                          <dt>{t("previousMargin")}</dt>
                          <dd>
                            {pct(lang, price.baseMargin)}{" "}
                            <small>
                              (
                              {percentagePoints(
                                lang,
                                price.recommended.margin - price.baseMargin,
                              )}
                              )
                            </small>
                          </dd>
                        </div>
                        <div>
                          <dt>{t("traditionalMargin")}</dt>
                          <dd>
                            {pct(lang, price.traditional.margin)}{" "}
                            <small>
                              (
                              {percentagePoints(
                                lang,
                                price.recommended.margin -
                                  price.traditional.margin,
                              )}
                              )
                            </small>
                          </dd>
                        </div>
                      </dl>
                    </>
                  )}
                </>
              }
            >
              {price && (
                <label className="plan-select">
                  {t("productReview")}
                  <select
                    value={price.id}
                    data-testid="ai-price-product"
                    onChange={(e) => setProductId(e.target.value)}
                  >
                    {plan.prices.map((p) => (
                      <option key={p.id} value={p.id}>
                        {itemName(lang, p.id, p.name)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <DecisionButtons
                module="prices"
                lang={lang}
                disabled={offline || !price}
                onDecide={(d) => decide("prices", d)}
              />
            </ModuleCard>
            <ModuleCard
              module="anomalies"
              lang={lang}
              headline={display.anomalies}
              why={t("whyAnomaly")}
              baseline={number(
                lang,
                plan.anomalies.filter((row) => row.traditional).length,
              )}
              confirmed={confirmation === "anomalies"}
              status={decisionStatus.anomalies}
              detail={
                <AnomalyDetails row={anomaly} lang={lang} state={state} />
              }
            >
              {anomaly && (
                <label className="plan-select">
                  {t("countPick")}
                  <select
                    value={anomaly.id}
                    onChange={(e) => setAnomalyId(e.target.value)}
                  >
                    {plan.anomalies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {labelAnomaly(a)}
                      </option>
                    ))}
                  </select>
                  <small>
                    {t(anomaly.flagged ? "flagged" : "normal")} ·{" "}
                    {cash(lang, anomaly.amountBs)}
                  </small>
                </label>
              )}
              <div className="plan-count-actions">
                <button
                  className="ui-button"
                  data-testid="ai-register-count"
                  disabled={offline}
                  onClick={() => {
                    setConfirmation(null);
                    setCountOpen(true);
                  }}
                >
                  <Plus size={16} />
                  {t("count")}
                </button>
                <DecisionButtons
                  module="anomalies"
                  lang={lang}
                  disabled={
                    offline ||
                    !anomaly ||
                    (anomaly.kind === "count"
                      ? anomaly.status !== "Pendiente"
                      : !waste)
                  }
                  onDecide={(d) => decide("anomalies", d)}
                />
              </div>
            </ModuleCard>
          </div>
          <details className="adm-section plan-history">
            <summary>{t("decisionHistory")}</summary>
            {!records.length && !state.salePrices?.length && (
              <p>{t("noHistory")}</p>
            )}
            {records.length > 0 && (
              <Section title={t("log")}>
                <DataTable
                  label={t("log")}
                  columns={[
                    t("model"),
                    t("status"),
                    legacy("reason"),
                    t("date"),
                  ]}
                >
                  {records.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">
                        {t(moduleName[r.type])} #{r.id}
                      </th>
                      <td>
                        {term(lang, r.status)}
                        {r.status === "Pendiente" && (
                          <button
                            className="ui-button ui-reject"
                            aria-label={legacy("reject") + " #" + r.id}
                            disabled={offline}
                            onClick={() =>
                              openReview({
                                id: r.id,
                                module: moduleName[r.type],
                                decision: "Rechazada",
                                detail: legacy("proposal") + " #" + r.id,
                                help: legacy("rejectInfo"),
                              })
                            }
                          >
                            {legacy("reject")}
                          </button>
                        )}
                      </td>
                      <td className="plan-prose">{r.reviewNote ?? "—"}</td>
                      <td>{dateLabel(lang, r.createdAt, true)}</td>
                    </tr>
                  ))}
                </DataTable>
              </Section>
            )}
            {Boolean(state.salePrices?.length) && (
              <Section title={t("saleLog")}>
                <DataTable
                  label={t("saleLog")}
                  columns={[t("product"), t("before"), t("next"), t("date")]}
                >
                  {state.salePrices.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">
                        {itemName(
                          lang,
                          p.productId,
                          state.products.find((x) => x.id === p.productId)
                            ?.name ?? p.productId,
                        )}
                      </th>
                      <td>{cash(lang, p.oldPrice)}</td>
                      <td>{cash(lang, p.newPrice)}</td>
                      <td>
                        {dateLabel(lang, p.createdAt)} ·{" "}
                        {dateLabel(lang, p.createdAt, true)}
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </Section>
            )}
          </details>
        </div>
      )}
      {review && (
        <DecisionForm
          review={review}
          lang={lang}
          actions={props.actions}
          onClose={() => setReview(null)}
          onConfirmed={setConfirmation}
        />
      )}
      {countOpen && (
        <CountForm
          {...props}
          onClose={() => setCountOpen(false)}
          onRecorded={(id) => {
            setAnomalyId("count-" + id);
            setConfirmation("anomalies");
          }}
        />
      )}
    </>
  );
}
