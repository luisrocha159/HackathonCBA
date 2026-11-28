import { auditDetail } from "../i18n";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  Filter,
  Minus,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { Ingredient, State } from "../types";
import { cash, dateLabel, itemName, quantity, term } from "./localize";
import { translator, type Language } from "./messages";
import type { PageProps } from "./settings";
import { DataTable, Empty, Heading, Modal, ReasonField, Section } from "./ui";

type Tab = "stock" | "moves" | "waste" | "purchases";
export function IngredientSelect({
  ingredients,
  id,
  setId,
  lang,
}: {
  ingredients: Ingredient[];
  id: string;
  setId: (id: string) => void;
  lang: Language;
}) {
  return (
    <label className="adm-field">
      {translator(lang)("ingredient")}
      <select
        value={id}
        onChange={(e) => setId(e.target.value)}
        name="ingredientId"
      >
        {ingredients.map((i) => (
          <option key={i.id} value={i.id}>
            {itemName(lang, i.id, i.name)}
          </option>
        ))}
      </select>
    </label>
  );
}
function StockTable({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang),
    [onlyLow, setOnlyLow] = useState(false),
    [search, setSearch] = useState("");
  const normalized = (text: string) =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const filtered = state.ingredients.filter(
    (i) =>
      (!onlyLow || i.belowMinimum) &&
      normalized(
        itemName(lang, i.id, i.name) + " " + i.id + " " + i.supplier,
      ).includes(normalized(search.trim())),
  );
  return (
    <Section
      title={t("stock")}
      subtitle={t("minimumLine")}
      tools={
        <div className="adm-tools">
          <label className="adm-search">
            <Search size={17} />
            <input
              aria-label={t("search")}
              placeholder={t("search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            className={"adm-btn " + (onlyLow ? "adm-selected" : "")}
            aria-pressed={onlyLow}
            onClick={() => setOnlyLow(!onlyLow)}
          >
            <Filter />
            {t("low")}
            <span className="adm-count">{state.alerts.length}</span>
          </button>
        </div>
      }
    >
      {filtered.length ? (
        <DataTable
          label={t("stock")}
          columns={[
            t("ingredient"),
            t("onHand"),
            t("minimum"),
            t("level"),
            t("supplier"),
            t("unitCost"),
          ]}
        >
          {filtered.map((i) => {
            const low = i.belowMinimum;
            return (
              <tr key={i.id} data-testid={"stock-" + i.id}>
                <th scope="row">
                  {itemName(lang, i.id, i.name)}
                  <small>{i.id}</small>
                </th>
                <td>
                  <strong className={low ? "adm-amber" : ""}>
                    {quantity(lang, i.stock, i.unit)}
                  </strong>
                </td>
                <td>{quantity(lang, i.minStock, i.unit)}</td>
                <td>
                  <div
                    className={"adm-stock-rail" + (low ? " is-low" : "")}
                    aria-label={t("level")}
                  >
                    <i style={{ width: i.stockPercent + "%" }} />
                    <b style={{ left: i.minimumPercent + "%" }} />
                  </div>
                  <small>{t(low ? "low" : "enough")}</small>
                </td>
                <td>{i.supplier}</td>
                <td>
                  {cash(lang, i.unitCost, 4)} /{" "}
                  {i.unit === "unid" ? t("unit") : i.unit}
                </td>
              </tr>
            );
          })}
        </DataTable>
      ) : (
        <div>
          <Empty>{t("noResults")}</Empty>
          <button
            className="adm-link"
            onClick={() => {
              setSearch("");
              setOnlyLow(false);
            }}
          >
            {t("clearFilters")}
          </button>
        </div>
      )}
    </Section>
  );
}
function MovementTable({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang);
  return (
    <Section title={t("moves")}>
      {state.movements.length ? (
        <DataTable
          label={t("moves")}
          columns={[
            t("ingredient"),
            t("qty"),
            t("type"),
            t("referenceId"),
            t("date"),
          ]}
        >
          {state.movements.map((m) => (
            <tr key={m.id}>
              <th scope="row">{itemName(lang, m.ingredientId, m.name)}</th>
              <td className={m.quantity > 0 ? "adm-green" : ""}>
                {m.quantity > 0 ? "+" : ""}
                {quantity(lang, m.quantity, m.unit)}
              </td>
              <td>{term(lang, m.type)}</td>
              <td>{auditDetail(lang, m.reference)}</td>
              <td>
                {dateLabel(lang, m.createdAt)} ·{" "}
                {dateLabel(lang, m.createdAt, true)}
              </td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <Empty>{t("noMoves")}</Empty>
      )}
    </Section>
  );
}
function WasteTable({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang);
  return (
    <Section title={t("waste")} subtitle={t("retainedWastes")}>
      <DataTable
        label={t("waste")}
        columns={[
          t("ingredient"),
          t("qty"),
          t("reason"),
          t("date"),
          t("total"),
        ]}
      >
        {state.wastes.map((w) => (
          <tr key={w.id}>
            <th scope="row">
              {itemName(lang, w.ingredientId, w.name)}
              {Boolean(w.historical) && <small>{t("reference")}</small>}
            </th>
            <td>−{quantity(lang, w.quantity, w.unit)}</td>
            <td>{w.historical ? term(lang, w.reason) : w.reason}</td>
            <td>{dateLabel(lang, w.date)}</td>
            <td>{cash(lang, w.cost)}</td>
          </tr>
        ))}
      </DataTable>
    </Section>
  );
}
function PurchaseList({
  state,
  lang,
  onReceive,
  offline,
}: {
  state: State;
  lang: Language;
  onReceive: (id: number) => void;
  offline: boolean;
}) {
  const t = translator(lang);
  return (
    <Section title={t("purchases")} subtitle={t("purchaseHelp")}>
      {!state.purchases.length ? (
        <Empty>{t("noPurchases")}</Empty>
      ) : (
        state.purchases.map((p) => (
          <article className="adm-purchase" key={p.id}>
            <header>
              <div>
                <h3>
                  {t("order")} #{p.id}
                </h3>
                <small>
                  {dateLabel(lang, p.createdAt)} ·{" "}
                  {p.sourceId ? t("proposal") + " #" + p.sourceId : t("manual")}
                </small>
              </div>
              <span
                className={
                  "adm-chip " +
                  (p.status === "Pendiente" ? "is-amber" : "is-green")
                }
              >
                {term(lang, p.status)}
              </span>
            </header>
            <div className="adm-list">
              {p.items.map((i) => (
                <div key={i.ingredientId} className="adm-list-row">
                  <span>
                    <strong>{itemName(lang, i.ingredientId, i.name)}</strong>
                    <small>
                      {state.suppliers.find((s) => s.id === i.supplierId)?.name}
                    </small>
                  </span>
                  <b>
                    {quantity(lang, i.quantity, i.unit)}
                    <small>{cash(lang, i.cost)}</small>
                  </b>
                </div>
              ))}
            </div>
            <footer>
              <div>
                <strong>{cash(lang, p.total)}</strong>
                <p>{p.reason}</p>
              </div>
              {p.status === "Pendiente" && (
                <button
                  className="adm-btn adm-primary"
                  disabled={offline}
                  onClick={() => onReceive(p.id)}
                >
                  <PackageCheck />
                  {t("receive")}
                </button>
              )}
            </footer>
          </article>
        ))
      )}
    </Section>
  );
}
function StockForm({
  kind,
  lang,
  state,
  actions,
  onClose,
}: { kind: "waste" | "purchase"; onClose: () => void } & PageProps) {
  const [id, setId] = useState(state.ingredients[0].id),
    t = translator(lang);
  const ingredient = state.ingredients.find((i) => i.id === id)!;
  const waste = kind === "waste";
  return (
    <Modal
      lang={lang}
      title={t(waste ? "logWaste" : "newPurchase")}
      help={t(waste ? "wasteHelp" : "purchaseHelp")}
      submitLabel={t(waste ? "doWaste" : "createPurchase")}
      danger={waste}
      onClose={onClose}
      onSubmit={async (data) => {
        const quantity = Number(data.get("quantity")),
          reason = String(data.get("reason"));
        if (waste)
          await actions.registrarMerma({ ingredientId: id, quantity, reason });
        else
          await actions.crearCompra({
            items: [{ ingredientId: id, quantity }],
            reason,
          });
      }}
    >
      <IngredientSelect
        ingredients={state.ingredients}
        id={id}
        setId={setId}
        lang={lang}
      />
      <label className="adm-field">
        {t("qty")} ({ingredient.unit === "unid" ? t("unit") : ingredient.unit})
        <input
          name="quantity"
          type="number"
          required
          min={1}
          max={waste ? ingredient.stock : 10000000}
          step={1}
        />
      </label>
      <ReasonField lang={lang} />
    </Modal>
  );
}
export function Inventory(props: PageProps) {
  const { state, lang, actions, offline } = props,
    t = translator(lang);
  const [tab, setTab] = useState<Tab>("stock"),
    [form, setForm] = useState<"waste" | "purchase" | null>(null),
    [receiving, setReceiving] = useState<number | null>(null);
  const tabs = [
    { id: "stock", icon: Boxes },
    { id: "moves", icon: ArrowLeftRight },
    { id: "waste", icon: Trash2 },
    { id: "purchases", icon: ClipboardList },
  ] as const;
  return (
    <>
      <Heading title={t("inventory")} description={t("inventoryIntro")}>
        <button
          className="adm-btn"
          disabled={offline}
          onClick={() => setForm("waste")}
        >
          <Minus />
          {t("logWaste")}
        </button>
        <button
          className="adm-btn adm-primary"
          disabled={offline}
          onClick={() => setForm("purchase")}
        >
          <Plus />
          {t("newPurchase")}
        </button>
      </Heading>
      <nav className="adm-tabs" aria-label={t("inventory")}>
        {tabs.map(({ id, icon: Icon }) => (
          <button
            className={tab === id ? "selected" : ""}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            key={id}
          >
            <Icon size={17} />
            {t(id)}
            {id === "purchases" &&
              state.purchases.some((p) => p.status === "Pendiente") && (
                <span className="adm-count">
                  {
                    state.purchases.filter((p) => p.status === "Pendiente")
                      .length
                  }
                </span>
              )}
          </button>
        ))}
      </nav>
      {tab === "stock" && <StockTable state={state} lang={lang} />}
      {tab === "moves" && <MovementTable state={state} lang={lang} />}
      {tab === "waste" && <WasteTable state={state} lang={lang} />}
      {tab === "purchases" && (
        <PurchaseList
          state={state}
          lang={lang}
          onReceive={setReceiving}
          offline={offline}
        />
      )}
      {form && (
        <StockForm {...props} kind={form} onClose={() => setForm(null)} />
      )}
      {receiving !== null && (
        <Modal
          lang={lang}
          title={t("order") + " #" + receiving}
          help={t("receiveHelp")}
          submitLabel={t("receive")}
          onClose={() => setReceiving(null)}
          onSubmit={async () => {
            await actions.recibirCompra({ id: receiving });
          }}
        >
          <span className="adm-chip is-amber">
            <ArrowDownLeft size={15} />
            {t("pendingReceive")}
          </span>
        </Modal>
      )}
    </>
  );
}
