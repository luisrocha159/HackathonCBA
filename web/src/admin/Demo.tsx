import { apiMessage } from "../errors";
import type { State } from "../types";
import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  Check,
  Circle,
  ClipboardCheck,
  LayoutDashboard,
  Play,
  Presentation,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import { useAdminStatus, type PageProps } from "./settings";
import { cash, itemName, quantity } from "./localize";
import { translator } from "./messages";
import { Audit } from "./Panel";
import { Heading, Modal, Notice, Section } from "./ui";
import { MarketArt } from "./MarketArt";

function downloadBackup(state: State) {
  const data = JSON.stringify(
    { exportedAt: new Date().toISOString(), ...state },
    null,
    2,
  );
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "el-valle-respaldo-" + state.businessDay + ".json";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Demo({ state, lang, actions, offline }: PageProps) {
  const { saved } = useAdminStatus();
  const t = translator(lang),
    [resetting, setResetting] = useState(false),
    [pending, setPending] = useState<"price" | "firstTwo" | "orders" | "snapshot" | null>(null),
    [error, setError] = useState("");
  const busy = pending !== null;
  const hasOrders = state.orders.some((o) => !o.historical);
  const beef = state.ingredients.find((i) => i.id === "INS-01")!;
  const increased = beef.unitCost === 0.056;
  async function action(
    kind: NonNullable<typeof pending>,
    operation: () => Promise<unknown>,
  ) {
    if (busy) return;
    setPending(kind);
    setError("");
    try {
      await operation();
      saved();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failure"));
    } finally {
      setPending(null);
    }
  }
  const checklist = [
    { id: "INS-01", target: 440 },
    { id: "INS-11", target: 500 },
    { id: "INS-13", target: 92 },
  ].map(({ id, target }) => {
    const i = state.ingredients.find((i) => i.id === id)!;
    return {
      id,
      name: itemName(lang, id, i.name),
      value: quantity(lang, i.stock, i.unit),
      target: quantity(lang, target, i.unit),
      ok: i.stock === target,
    };
  });
  checklist.push({
    id: "sales",
    name: t("sales"),
    value: cash(lang, state.summary.sales),
    target: cash(lang, 504),
    ok: state.summary.sales === 504,
  });
  return (
    <>
      <Heading title={t("demo")} description={t("demoIntro")}>
        <a className="ui-button ui-primary" href="#command">
          <LayoutDashboard />
          {t("dashboard")}
        </a>
      </Heading>
      <section className="adm-demo-banner">
        <div>
          <h2>{t("scenario")}</h2>
          <p>{t("scenarioIntro")}</p>
        </div>
        <MarketArt />
      </section>
      {error && <Notice text={apiMessage(error, lang)} error />}
      <div className="adm-two">
        <Section
          title={t("market")}
          subtitle={t("increaseText")}
          tools={<TrendingUp size={20} />}
        >
          <div className="adm-demo-price">
            <small>{t("priced")}</small>
            <strong>
              {cash(lang, beef.purchaseUnitCost)}
              <small> / kg</small>
            </strong>
          </div>
          <button
            className="ui-button ui-primary"
            data-testid="demo-price"
            aria-busy={pending === "price"}
            disabled={increased || busy || offline}
            onClick={() => action("price", actions.aplicarAlzaDemo)}
          >
            {increased ? <Check /> : <TrendingUp />}
            {t(increased ? "raised" : "raise")}
          </button>
        </Section>
        <Section title={t("officialOrders")}>
          <ol className="adm-scenario-orders">
            <li>
              <b>#101</b>
              <span>
                {t("table")} 3
                <small>
                  6 {t("classic")} + 4 {t("juice")}
                </small>
              </span>
            </li>
            <li>
              <b>#102</b>
              <span>
                {t("takeaway")}
                <small>
                  4 {t("classic")} + 4 trancapechos + 2 {t("soda")}
                </small>
              </span>
            </li>
            <li>
              <b>#103</b>
              <span>
                {t("table")} 1
                <small>
                  2 trancapechos + 2 {t("juice")} + 2 {t("soda")}
                </small>
              </span>
            </li>
          </ol>
          <div className="adm-buttons">
            <button
              className="ui-button ui-primary"
              data-testid="demo-first-two"
              aria-busy={pending === "firstTwo"}
              disabled={busy || hasOrders || offline}
              onClick={() =>
                action("firstTwo", () =>
                  actions.cargarPedidosDemo({
                    firstTwoOnly: true,
                    referenceStates: true,
                  }),
                )
              }
            >
              <Play />
              {t("firstTwo")}
            </button>
            <button
              className="ui-button"
              data-testid="demo-orders"
              aria-busy={pending === "orders"}
              disabled={busy || hasOrders || offline}
              onClick={() => action("orders", () => actions.cargarPedidosDemo({}))}
            >
              <Play />
              {t("quickLoad")}
            </button>
            <button
              className="ui-button ui-text"
              aria-busy={pending === "snapshot"}
              disabled={busy || hasOrders || offline}
              onClick={() =>
                action("snapshot", () =>
                  actions.cargarPedidosDemo({ referenceStates: true }),
                )
              }
            >
              {t("snapshot")}
            </button>
          </div>
        </Section>
      </div>
      <Section title={t("verify")} tools={<ClipboardCheck size={20} />}>
        <div className="adm-checks">
          {checklist.map((c) => (
            <div
              key={c.id}
              data-testid={"demo-check-" + c.id}
              data-complete={c.ok}
            >
              <span
                className={"adm-check-mark " + (c.ok ? "is-done" : "")}
                aria-label={t(c.ok ? "check" : "pendingCheck")}
              >
                {c.ok ? <Check size={17} /> : <Circle size={13} />}
              </span>
              <div>
                <small>{c.name}</small>
                <strong>{c.value}</strong>
                <small>
                  {t("target")} · {c.target}
                </small>
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Section title={t("resources")}>
        <div className="adm-resources">
          <a className="ui-button" href="/reference.html">
            <BookOpen />
            {t("referencePack")}
            <ArrowUpRight />
          </a>
          <a
            className="ui-button"
            href="/presentation.html"
            target="_blank"
            rel="noopener"
          >
            <Presentation />
            {t("slides")}
            <ArrowUpRight />
          </a>
          <button className="ui-button" onClick={() => downloadBackup(state)}>
            <ArrowDownToLine />
            {t("backup")}
          </button>
          <button
            className="ui-button ui-danger"
            disabled={offline}
            onClick={() => setResetting(true)}
          >
            <RotateCcw />
            {t("reset")}
          </button>
        </div>
      </Section>
      <Section title={t("audit")}>
        <Audit state={state} lang={lang} limit={14} />
      </Section>
      {resetting && (
        <Modal
          lang={lang}
          title={t("reset")}
          help={t("resetHelp")}
          submitLabel={t("reset")}
          danger
          onClose={() => setResetting(false)}
          onSubmit={async (data) => {
            await actions.restaurarEscenario({
              confirm: String(data.get("confirm")),
            });
          }}
        >
          <label className="adm-field">
            {t("typeReset")}
            <input
              name="confirm"
              pattern="RESTAURAR"
              required
              autoComplete="off"
            />
          </label>
        </Modal>
      )}
    </>
  );
}
