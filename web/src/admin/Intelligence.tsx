import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Check,
  ClipboardList,
  FlaskConical,
  Info,
  Leaf,
  Play,
  Sprout,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Forecast, Recommendation } from "../types";
import {
  cash,
  dateLabel,
  itemName,
  number,
  pct,
  quantity,
  term,
} from "./localize";
import { translator, type Language } from "./messages";
import {
  DataTable,
  Empty,
  Heading,
  Modal,
  Notice,
  ReasonField,
  Section,
} from "./ui";
import type { PageProps } from "./settings";

async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { cache: "no-store", signal });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
function ForecastView({
  lang,
  businessDay,
}: {
  lang: Language;
  businessDay: string;
}) {
  const [data, setData] = useState<Forecast | null>(null),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0),
    t = translator(lang);
  useEffect(() => {
    const abort = new AbortController();
    setError(false);
    setData(null);
    read<Forecast>("/api/forecast", abort.signal)
      .then((v) => {
        if (!abort.signal.aborted) setData(v);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, [businessDay, retry]);
  return (
    <Section
      title={t("forecast")}
      subtitle={t("sampleNote")}
      tools={<Sprout size={21} />}
    >
      {error ? (
        <div>
          <Notice text={t("fetchError")} error />
          <button className="adm-btn" onClick={() => setRetry((n) => n + 1)}>
            {t("retry")}
          </button>
        </div>
      ) : !data ? (
        <Empty>{t("load")}</Empty>
      ) : (
        <>
          <div className="adm-forecast-meta">
            <span>
              {t("days")} <b>{data.days}</b>
            </span>
            <span className="adm-chip is-amber">
              {t("confidence")} · {term(lang, data.confidence)}
            </span>
          </div>
          <DataTable
            label={t("forecast")}
            columns={[t("product"), t("observed"), t("predicted")]}
          >
            {data.products.map((p) => (
              <tr key={p.id}>
                <th scope="row">{itemName(lang, p.id, p.name)}</th>
                <td>{p.observed}</td>
                <td>
                  <strong>{number(lang, p.mean, 1)}</strong>
                </td>
              </tr>
            ))}
          </DataTable>
        </>
      )}
    </Section>
  );
}
interface Lab {
  seed: number;
  modelMae: number;
  baselineMae: number;
  improvement: number;
  points: {
    product: string;
    dayIndex: number;
    actual: number;
    predicted: number;
  }[];
}
function LabView({ lang }: { lang: Language }) {
  const t = translator(lang),
    [data, setData] = useState<Lab | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function run() {
    setBusy(true);
    setError(false);
    try {
      setData(await read<Lab>("/api/lab"));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section
      title={t("lab")}
      subtitle={t("labIntro")}
      tools={
        <span className="adm-chip is-amber">
          <FlaskConical size={15} />
          {t("synthetic")}
        </span>
      }
    >
      {error && <Notice text={t("fetchError")} error />}
      {data ? (
        <>
          <div className="adm-lab-stats">
            <div>
              <span>
                {t("mae")} · {t("model")}
              </span>
              <b>{number(lang, data.modelMae, 2)}</b>
            </div>
            <div>
              <span>
                {t("mae")} · {t("rule")}
              </span>
              <b>{number(lang, data.baselineMae, 2)}</b>
            </div>
            <div>
              <span>{t("improvement")}</span>
              <b>{pct(lang, data.improvement)}</b>
            </div>
          </div>
          <p className="adm-note">
            {t("cases")} {data.points.length} · {t("seed")} {data.seed}
          </p>
          <h3>{itemName(lang, "PROD-01", "Silpancho Clásico")}</h3>
          <div className="adm-legend">
            <span>
              <i />
              {t("actual")}
            </span>
            <span>
              <i />
              {t("trained")}
            </span>
          </div>
          <ResponsiveContainer
            initialDimension={{ width: 340, height: 150 }}
            minWidth={0}
            width="100%"
            height={150}
          >
            <LineChart
              data={data.points
                .filter((p) => p.product === "Silpancho Clásico")
                .map((p) => ({ ...p, day: p.dayIndex + 1 }))}
              margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 4"
                stroke="#deded5"
              />
              <XAxis dataKey="day" name={t("day")} tick={{ fontSize: 11 }} />
              <YAxis width={32} tick={{ fontSize: 11 }} />
              <Tooltip labelFormatter={(v) => t("day") + " " + v} />
              <Line
                name={t("actual")}
                dataKey="actual"
                stroke="#a8751b"
                dot={false}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                name={t("trained")}
                dataKey="predicted"
                stroke="#265f47"
                dot={false}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <p className="adm-note">{t("syntheticNote")}</p>
        </>
      ) : (
        <button className="adm-btn" disabled={busy} onClick={run}>
          <Play />
          {busy ? t("load") : t("run")}
        </button>
      )}
    </Section>
  );
}
type Decision = "Aprobada" | "Rechazada";
type Review = (id: number, decision: Decision) => void;
function Proposal({
  r,
  lang,
  onReview,
}: {
  r: Recommendation;
  lang: Language;
  onReview: Review;
}) {
  const t = translator(lang),
    data = r.data,
    lines = data.items.filter((i) => i.recommended || i.traditional);
  return (
    <Section
      title={t("proposal") + " #" + r.id}
      subtitle={
        dateLabel(lang, data.businessDay || r.createdAt) +
        " · " +
        t("horizon") +
        " " +
        data.horizon
      }
      tools={<span className="adm-chip is-green">{term(lang, r.status)}</span>}
    >
      <p className="adm-info">
        <TriangleAlert size={18} />
        {t(data.forecast.days < 14 ? "risk" : "regularRisk")}
      </p>
      {lines.length ? (
        <DataTable
          label={t("proposal")}
          columns={[
            t("ingredient"),
            t("onHand"),
            t("incoming"),
            t("minRule"),
            t("suggested"),
            t("estimate"),
          ]}
        >
          {lines.map((i) => (
            <tr key={i.id}>
              <th scope="row">
                {itemName(lang, i.id, i.name)}
                <details className="adm-explanation">
                  <summary>{t("explain")}</summary>
                  <p>
                    {t("demand")} {quantity(lang, i.demand, i.unit)} +{" "}
                    {t("reserve")} {i.minStock} − {t("onHand")} {i.stock} −{" "}
                    {t("incoming")} {i.incoming}
                  </p>
                  {i.priceChange > 0.01 && (
                    <p>
                      {t("impact")} +{pct(lang, i.priceChange)}
                    </p>
                  )}
                </details>
              </th>
              <td>{quantity(lang, i.stock, i.unit)}</td>
              <td>{quantity(lang, i.incoming, i.unit)}</td>
              <td>{quantity(lang, i.traditional, i.unit)}</td>
              <td>
                <strong>{quantity(lang, i.recommended, i.unit)}</strong>
                <small>{term(lang, i.urgency)}</small>
              </td>
              <td>{cash(lang, i.estimatedCost)}</td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <Empty>{t("noBuy")}</Empty>
      )}
      <div className="adm-proposal-foot">
        <div>
          <small>{t("estimate")}</small>
          <strong>{cash(lang, data.total)}</strong>
        </div>
        {r.status === "Pendiente" ? (
          <div className="adm-buttons">
            <button
              className="adm-btn"
              onClick={() => onReview(r.id, "Rechazada")}
            >
              <X />
              {t("reject")}
            </button>
            <button
              className="adm-btn adm-primary"
              disabled={!data.items.some((i) => i.recommended > 0)}
              onClick={() => onReview(r.id, "Aprobada")}
            >
              <Check />
              {t("approve")}
            </button>
          </div>
        ) : (
          <span>{r.reviewNote}</span>
        )}
      </div>
      <details className="adm-detail">
        <summary>{t("how")}</summary>
        <p>{t("method")}</p>
        <p>
          {t("takeawayShare")} · {pct(lang, data.takeawayShare)}
        </p>
      </details>
    </Section>
  );
}
function PurchasePlanning({ state, lang, mutate }: PageProps) {
  const t = translator(lang),
    [horizon, setHorizon] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [review, setReview] = useState<{
    id: number;
    decision: Decision;
  } | null>(null);
  const onReview: Review = (id, decision) => setReview({ id, decision });
  const [proposal, ...history] = state.recommendations;
  async function generate() {
    setBusy(true);
    setError("");
    try {
      await mutate("/api/recommendations", { horizon });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failure"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="adm-model-intro">
        <span className="adm-model-icon">
          <Sprout size={38} />
        </span>
        <div>
          <span className="adm-model-tag">
            <Leaf size={14} />
            {t("modelLocal")}
          </span>
          <h2>{t("buyModule")}</h2>
          <p>{t("modelRuleInfo")}</p>
        </div>
        <div className="adm-model-controls">
          <label>
            {t("horizon")}
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button
            className="adm-btn adm-gold"
            disabled={busy}
            onClick={generate}
          >
            <ClipboardList />
            {busy ? t("load") : t("generate")}
          </button>
        </div>
      </section>
      {error && <Notice text={error} error />}
      {proposal ? (
        <Proposal r={proposal} lang={lang} onReview={onReview} />
      ) : (
        <Section title={t("moduleIntro")}>
          <div className="adm-compare">
            <div>
              <ClipboardList />
              <h3>{t("minRule")}</h3>
              <p>{t("minRuleInfo")}</p>
            </div>
            <div>
              <BadgeCheck />
              <h3>{t("modelRule")}</h3>
              <p>{t("modelRuleInfo")}</p>
            </div>
          </div>
          <p className="adm-info">
            <Info size={17} />
            {t("firstProposal")}
          </p>
        </Section>
      )}
      <div className="adm-two">
        <ForecastView lang={lang} businessDay={state.businessDay} />
        <LabView lang={lang} />
      </div>
      {history.length > 0 && (
        <Section title={t("history")}>
          {history.map((r) => (
            <div className="adm-list-row" key={r.id}>
              <span>
                <strong>
                  {t("proposal")} #{r.id} · {cash(lang, r.data.total)}
                </strong>
                <small>
                  {dateLabel(lang, r.data.businessDay || r.createdAt)} ·{" "}
                  {term(lang, r.status)} {r.reviewNote}
                </small>
              </span>
              {r.status === "Pendiente" && (
                <button
                  className="adm-btn"
                  onClick={() => onReview(r.id, "Rechazada")}
                >
                  {t("reject")}
                </button>
              )}
            </div>
          ))}
        </Section>
      )}
      {review && (
        <Modal
          lang={lang}
          title={
            t(review.decision === "Aprobada" ? "approveTitle" : "rejectTitle") +
            " #" +
            review.id
          }
          help={t(
            review.decision === "Aprobada" ? "approveInfo" : "rejectInfo",
          )}
          submitLabel={t(
            review.decision === "Aprobada" ? "approveGo" : "reject",
          )}
          onClose={() => setReview(null)}
          onSubmit={async (form) => {
            await mutate("/api/recommendations/" + review.id + "/review", {
              decision: review.decision,
              reason: String(form.get("reason")),
            });
          }}
        >
          <ReasonField lang={lang} />
        </Modal>
      )}
    </>
  );
}
// The hub only mounts implemented modules. Future modules can join this registry.
const intelligenceModules = [{ id: "purchases", Component: PurchasePlanning }];
export function Intelligence(props: PageProps) {
  const t = translator(props.lang);
  return (
    <>
      <Heading title={t("intelligence")} description={t("intelligenceIntro")} />
      {intelligenceModules.map(({ id, Component }) => (
        <Component key={id} {...props} />
      ))}
    </>
  );
}
