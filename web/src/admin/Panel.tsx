import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Boxes,
  ChefHat,
  CircleDollarSign,
  Clock3,
  CookingPot,
  ListOrdered,
  Plus,
  ReceiptText,
  TriangleAlert,
  TrendingUp,
  Wine,
} from "lucide-react";
import type { State } from "../types";
import type { PageProps } from "./settings";
import { translator, type Language } from "./messages";
import {
  percentagePoints,
  auditDetail,
  cash,
  dateLabel,
  itemName,
  number,
  pct,
  quantity,
  term,
} from "./localize";
import { DataTable, Empty, Heading, Modal, Section } from "./ui";
import { MarketArt } from "./MarketArt";
import "../operations/operations.css";

type DataProps = { state: State; lang: Language };
export function Audit({
  state,
  lang,
  limit = 8,
}: { limit?: number } & DataProps) {
  const t = translator(lang);
  return (
    <div className="adm-log">
      {state.audit.slice(0, limit).map((a) => (
        <div className="adm-log-line" key={a.id}>
          <time dateTime={a.created_at} title={dateLabel(lang, a.created_at)}>
            {dateLabel(lang, a.created_at, true)}
          </time>
          <span className="adm-log-dot" />
          <div>
            <strong>{term(lang, a.action)}</strong>
            <p>{auditDetail(lang, a.detail)}</p>
          </div>
          <small>{term(lang, a.actor)}</small>
        </div>
      ))}
      {!state.audit.length && <Empty>{t("historyEmpty")}</Empty>}
    </div>
  );
}
function Levels({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang);
  return (
    <Section
      title={t("stockWatch")}
      tools={
        <span
          className={
            "status-chip " + (state.alerts.length ? "is-amber" : "is-green")
          }
        >
          <Boxes size={14} />
          {state.alerts.length}
        </span>
      }
    >
      {state.alerts.length ? (
        <div className="adm-list">
          {state.alerts.map((i) => (
            <div className="adm-list-row" key={i.id}>
              <span className="adm-icon-box is-amber">
                <TriangleAlert size={18} />
              </span>
              <span>
                <strong>{itemName(lang, i.id, i.name)}</strong>
                <small>
                  {t("minimum")} {quantity(lang, i.minStock, i.unit)}
                </small>
              </span>
              <b className="adm-amber">{quantity(lang, i.stock, i.unit)}</b>
            </div>
          ))}
        </div>
      ) : (
        <div className="adm-stock-ok">
          <BadgeCheck size={28} />
          <div>
            <strong>{t("enough")}</strong>
            <p>{t("allAbove")}</p>
          </div>
        </div>
      )}
      <a className="ui-button ui-text" href="#inventory">
        {t("seeInventory")}
        <ArrowRight size={16} />
      </a>
    </Section>
  );
}
function Sold({ state, lang }: DataProps) {
  const t = translator(lang);
  const max = Math.max(1, ...state.products.map((p) => p.unitsSold));
  return (
    <Section
      title={t("unitsSold")}
      subtitle={t("unitsConfirmed")}
      tools={<span className="status-chip">{t("menu")}</span>}
    >
      <div className="adm-sales-list">
        {state.products.map((p) => (
          <div className="adm-sale" key={p.id}>
            <span>{itemName(lang, p.id, p.name)}</span>
            <div className="adm-rail">
              <i style={{ width: (p.unitsSold / max) * 100 + "%" }} />
            </div>
            <b>{number(lang, p.unitsSold)}</b>
          </div>
        ))}
      </div>
    </Section>
  );
}
function CompactPanel({ state, lang }: DataProps) {
  const t = translator(lang);
  return (
    <div className="adm-mini">
      <div className="adm-mini-stats">
        <div>
          <span>{t("sales")}</span>
          <strong data-testid="admin-sales">
            {cash(lang, state.summary.sales)}
          </strong>
        </div>
        <div>
          <span>{t("stockAlerts")}</span>
          <strong>{state.alerts.length}</strong>
        </div>
      </div>
      <div className="adm-mini-stock">
        {state.ingredients
          .filter((i) =>
            ["INS-01", "INS-11", "INS-12", "INS-13"].includes(i.id),
          )
          .map((i) => (
            <div key={i.id} className={i.belowMinimum ? "is-low" : ""}>
              <span>{itemName(lang, i.id, i.name)}</span>
              <b>{quantity(lang, i.stock, i.unit)}</b>
            </div>
          ))}
      </div>
      <div className="adm-mini-margins">
        <strong>{t("marginChange")}</strong>
        {state.products
          .filter((p) => p.area === "Cocina")
          .map((p) => (
            <div key={p.id}>
              <span>{itemName(lang, p.id, p.name)}</span>
              <b>
                {pct(lang, p.baseMargin)} → {pct(lang, p.margin)}
              </b>
              <span
                className="adm-margin-delta"
                data-testid={"margin-delta-" + p.id}
              >
                {percentagePoints(lang, p.marginDelta)}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
export function Panel({ state, lang, actions, offline, compact }: PageProps) {
  const [closing, setClosing] = useState(false),
    t = translator(lang);
  if (compact) return <CompactPanel state={state} lang={lang} />;
  const recent = state.orders.filter(
    (o) => !o.historical && o.businessDay === state.businessDay,
  );
  const stats = [
    {
      label: t("foodCost"),
      value: cash(lang, state.summary.cost),
      icon: ReceiptText,
    },
    {
      label: t("grossMargin"),
      value: pct(lang, state.summary.margin),
      icon: TrendingUp,
    },
    {
      label: t("active"),
      value: number(lang, state.summary.active),
      icon: ListOrdered,
    },
    {
      label: t("stockAlerts"),
      value: number(lang, state.alerts.length),
      icon: Boxes,
    },
  ];
  return (
    <>
      <Heading title={t("panel")} description={t("panelIntro")}>
        <button
          className="ui-button ui-danger"
          disabled={offline}
          onClick={() => setClosing(true)}
        >
          <Clock3 />
          {t("closeDay")}
        </button>
        <a className="ui-button ui-primary" href="#cash">
          <Plus />
          {t("sell")}
        </a>
      </Heading>
      <div className="adm-kpis">
        <section className="adm-sales-total">
          <div className="adm-sales-top">
            <Banknote size={22} />
            <h2>{t("sales")}</h2>
          </div>
          <strong data-testid="admin-sales">
            {cash(lang, state.summary.sales)}
          </strong>
          <div className="adm-sales-foot">
            <CircleDollarSign size={15} />
            {t("collected")} · {cash(lang, state.summary.collected)}
          </div>
          <MarketArt />
        </section>
        <div className="adm-ledger">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label}>
              <span>
                <Icon size={17} />
                {label}
              </span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="adm-two">
        <Sold state={state} lang={lang} />
        <Levels state={state} lang={lang} />
      </div>
      <div className="adm-two">
        <Section
          title={t("activity")}
          tools={<span className="adm-live-dot" />}
        >
          <Audit state={state} lang={lang} />
        </Section>
        <Section title={t("pendingTickets")} tools={<CookingPot size={19} />}>
          {(["Cocina", "Barra"] as const).map((area) => {
            const count = state.tickets.filter(
              (ticket) =>
                ticket.area === area &&
                ["Pendiente", "En preparación"].includes(ticket.status),
            ).length;
            return (
              <div className="adm-list-row" key={area}>
                <span className="adm-icon-box">
                  {area === "Cocina" ? <ChefHat /> : <Wine />}
                </span>
                <strong>{term(lang, area)}</strong>
                <b>{count}</b>
              </div>
            );
          })}
        </Section>
      </div>
      <Section
        title={t("latest")}
        tools={
          <a className="ui-button ui-text" href="#cash">
            {t("sell")}
            <ArrowUpRight size={16} />
          </a>
        }
      >
        {recent.length ? (
          <DataTable
            label={t("latest")}
            columns={[t("order"), t("operations"), t("status"), t("total")]}
          >
            {recent.slice(0, 5).map((o) => (
              <tr key={o.id}>
                <td>#{o.id}</td>
                <td>
                  {o.mode === "mesa"
                    ? t("table") + " " + o.table
                    : t("takeaway")}
                </td>
                <td>{term(lang, o.status)}</td>
                <td>{cash(lang, o.total)}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <Empty>{t("noOrders")}</Empty>
        )}
      </Section>
      {closing && (
        <Modal
          title={t("closeDay")}
          help={t("closeHelp")}
          submitLabel={t("closeDay")}
          lang={lang}
          danger
          onClose={() => setClosing(false)}
          onSubmit={async () => {
            await actions.cerrarJornada();
          }}
        />
      )}
    </>
  );
}
