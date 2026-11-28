import { useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Filter,
  Minus,
  PackageCheck,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { localDateTime } from "../ai/model-state";
import { strings } from "../i18n";
import type { Ingredient, State } from "../types";
import {
  auditDetail,
  cash,
  dateLabel,
  itemName,
  number,
  priceNote,
  quantity,
  term,
} from "./localize";
import { inventoryText, translator, type Language } from "./messages";
import { PurchaseSuggestion } from "./PurchaseReview";
import type { InventoryTab as Tab, PageProps } from "./settings";
import { DataTable, Empty, Heading, Modal, ReasonField, Section } from "./ui";

type FormKind = "waste" | "purchase";
type OpenForm = (kind: FormKind, ingredientId?: string) => void;
type Movement = State["movements"][number];
type Price = State["prices"][number];
const noPurchaseReason = inventoryText("es")("noPurchaseReason");

const tabs = [
  { id: "stock", icon: Boxes, summary: "low" },
  { id: "moves", icon: ArrowLeftRight, summary: "movesToday" },
  { id: "waste", icon: Trash2, summary: "wasteToday" },
  { id: "purchases", icon: ClipboardList, summary: "pendingPurchases" },
] as const;
const movementTypes = {
  venta: { label: "consumption", icon: ReceiptText },
  merma: { label: "wasteRecord", icon: Trash2 },
  compra: { label: "received", icon: PackageCheck },
  ajuste: { label: "adjustment", icon: ClipboardList },
  cancelación: { label: "returnStock", icon: RotateCcw },
} as const;

const dayOf = (value: string) => localDateTime(value).slice(0, 10);
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

function supplierName(state: State, id: string) {
  return state.suppliers.find((supplier) => supplier.id === id)?.name ?? id;
}

function Example({
  lang,
  text,
  sample,
  action,
}: {
  lang: Language;
  text: string;
  sample: string;
  action?: ReactNode;
}) {
  return (
    <div className="inventory-example">
      <p>{text}</p>
      <div className="inventory-example-row">
        <small>{inventoryText(lang)("example")}</small>
        <span>{sample}</span>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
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

function StockTable({
  state,
  lang,
  offline,
  onlyLow,
  setOnlyLow,
  openForm,
}: {
  state: State;
  lang: Language;
  offline: boolean;
  onlyLow: boolean;
  setOnlyLow: (value: boolean) => void;
  openForm: OpenForm;
}) {
  const t = translator(lang),
    labels = inventoryText(lang);
  const [search, setSearch] = useState("");
  const query = normalize(search.trim());
  const filtered = state.ingredients.filter(
    (i) =>
      (!onlyLow || i.belowMinimum) &&
      normalize(
        [itemName(lang, i.id, i.name), i.name, i.id, i.supplier].join(" "),
      ).includes(query),
  );
  return (
    <Section
      className="inventory-stock"
      title={t("stock")}
      subtitle={t("minimumLine")}
      tools={
        <div className="adm-tools">
          <label className="adm-search">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label={t("search")}
              placeholder={t("search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            className="ui-button ui-segment"
            aria-pressed={onlyLow}
            onClick={() => setOnlyLow(!onlyLow)}
          >
            <Filter aria-hidden="true" />
            {labels("lowOnly")}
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
            labels("actions"),
          ]}
        >
          {filtered.map((i) => {
            const low = i.belowMinimum;
            const name = itemName(lang, i.id, i.name);
            const StatusIcon = low ? CircleAlert : CheckCircle2;
            return (
              <tr key={i.id} data-testid={"stock-" + i.id}>
                <th scope="row">
                  {name}
                  <small>{i.id}</small>
                </th>
                <td>
                  <span className="inventory-cell-label">{t("onHand")}</span>
                  <strong className={low ? "adm-amber" : ""}>
                    {quantity(lang, i.stock, i.unit)}
                  </strong>
                </td>
                <td>
                  <span className="inventory-cell-label">{t("minimum")}</span>
                  {quantity(lang, i.minStock, i.unit)}
                </td>
                <td className="inventory-stock-level">
                  <span
                    className={"status-chip " + (low ? "is-amber" : "is-green")}
                  >
                    <StatusIcon size={15} aria-hidden="true" />
                    {t(low ? "low" : "enough")}
                  </span>
                  <div
                    className={"adm-stock-rail" + (low ? " is-low" : "")}
                    aria-hidden="true"
                  >
                    <i style={{ width: i.stockPercent + "%" }} />
                    <b style={{ left: i.minimumPercent + "%" }} />
                  </div>
                </td>
                <td>
                  <span className="inventory-cell-label">{t("supplier")}</span>
                  {i.supplier}
                </td>
                <td>
                  <span className="inventory-cell-label">{t("unitCost")}</span>
                  {cash(lang, i.unitCost, i.unit === "unid" ? 2 : 4)} /{" "}
                  {i.unit === "unid" ? t("unit") : i.unit}
                </td>
                <td className="inventory-stock-actions">
                  <div className="inventory-actions">
                    <button
                      className="ui-button ui-text"
                      disabled={offline}
                      aria-label={t("logWaste") + " · " + name}
                      onClick={() => openForm("waste", i.id)}
                    >
                      <Minus aria-hidden="true" /> {t("logWaste")}
                    </button>
                    <button
                      className="ui-button"
                      disabled={offline}
                      aria-label={labels("buy") + " · " + name}
                      onClick={() => openForm("purchase", i.id)}
                    >
                      <ShoppingCart aria-hidden="true" /> {labels("buy")}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </DataTable>
      ) : state.ingredients.length ? (
        <div>
          <Empty>{t("noResults")}</Empty>
          <button
            className="ui-button ui-text"
            onClick={() => {
              setSearch("");
              setOnlyLow(false);
            }}
          >
            {t("clearFilters")}
          </button>
        </div>
      ) : (
        <Example
          lang={lang}
          text={labels("stockEmpty")}
          sample={labels("stockExample")}
        />
      )}
    </Section>
  );
}

function movementLabel(lang: Language, type: string) {
  const movement = movementTypes[type as keyof typeof movementTypes];
  return movement ? inventoryText(lang)(movement.label) : term(lang, type);
}

function movementReference(lang: Language, { type, reference }: Movement) {
  const t = translator(lang);
  const orderId = /^PED-(\d+)$/.exec(reference)?.[1];
  const purchaseId = /^OC-(\d+)$/.exec(reference)?.[1];
  if (orderId) return inventoryText(lang)("orderReference") + " #" + orderId;
  if (purchaseId) return t("order") + " #" + purchaseId;
  const detail = auditDetail(lang, reference);
  return type === "merma" ? t("reason") + " · " + detail : detail;
}

function SignedQuantity({
  lang,
  value,
  unit,
}: {
  lang: Language;
  value: number;
  unit: string;
}) {
  const text = inventoryText(lang);
  const Icon = value < 0 ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className={"inventory-delta" + (value > 0 ? " adm-green" : "")}>
      {value !== 0 && (
        <Icon
          size={16}
          aria-label={text(value < 0 ? "outflow" : "inflow")}
          role="img"
        />
      )}
      {value < 0 ? "−" : value > 0 ? "+" : ""}
      {quantity(lang, Math.abs(value), unit)}
    </span>
  );
}

function MovementTimeline({
  state,
  lang,
  today,
}: {
  state: State;
  lang: Language;
  today: number;
}) {
  const t = translator(lang),
    labels = inventoryText(lang);
  const [type, setType] = useState(""),
    [ingredient, setIngredient] = useState("");
  const filtered = state.movements.filter(
    (m) =>
      (!type || m.type === type) &&
      (!ingredient || m.ingredientId === ingredient),
  );
  const groups = new Map<string, Movement[]>();
  for (const movement of filtered.sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  )) {
    const day = dayOf(movement.createdAt);
    const rows = groups.get(day) ?? [];
    rows.push(movement);
    groups.set(day, rows);
  }
  const types = new Set([
    ...Object.keys(movementTypes),
    ...state.movements.map((m) => m.type),
  ]);
  return (
    <Section
      className="inventory-movements"
      title={t("moves")}
      subtitle={labels("moveIntro")}
      tools={
        <div className="inventory-filters">
          <label className="adm-field">
            {t("type")}
            <select
              aria-label={t("type")}
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">{labels("allTypes")}</option>
              {[...types].map((value) => (
                <option key={value} value={value}>
                  {movementLabel(lang, value)}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            {t("ingredient")}
            <select
              aria-label={t("ingredient")}
              value={ingredient}
              onChange={(e) => setIngredient(e.target.value)}
            >
              <option value="">{labels("allIngredients")}</option>
              {state.ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {itemName(lang, i.id, i.name)}
                </option>
              ))}
            </select>
          </label>
        </div>
      }
    >
      {today === 0 && (
        <Example
          lang={lang}
          text={labels("moveEmpty")}
          sample={labels("moveExample")}
          action={
            <a className="ui-button" href="#cash">
              {labels("goToCash")} <ArrowRight aria-hidden="true" />
            </a>
          }
        />
      )}
      {!groups.size && state.movements.length > 0 && (
        <div>
          <Empty>{labels("noMatches")}</Empty>
          <button
            className="ui-button ui-text"
            onClick={() => {
              setType("");
              setIngredient("");
            }}
          >
            {labels("clearFilters")}
          </button>
        </div>
      )}
      {[...groups].map(([day, rows]) => (
        <section className="inventory-timeline-day" key={day}>
          <h3>
            <time dateTime={day}>{dateLabel(lang, day)}</time>
          </h3>
          <ol className="inventory-timeline">
            {rows.map((m) => {
              const Icon =
                movementTypes[m.type as keyof typeof movementTypes]?.icon ??
                ArrowLeftRight;
              return (
                <li key={m.id} className="inventory-timeline-entry">
                  <span className="inventory-timeline-icon">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <b>{movementLabel(lang, m.type)}</b>
                    <span>{itemName(lang, m.ingredientId, m.name)}</span>
                    <small>{movementReference(lang, m)}</small>
                  </div>
                  <div>
                    <SignedQuantity
                      lang={lang}
                      value={m.quantity}
                      unit={m.unit}
                    />
                    <time dateTime={m.createdAt}>
                      {dateLabel(lang, m.createdAt, true)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </Section>
  );
}

function CountHistory({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang),
    labels = inventoryText(lang);
  if (!state.counts.length) return null;
  return (
    <Section title={labels("counts")}>
      <DataTable
        label={labels("counts")}
        columns={[
          t("ingredient"),
          labels("theoretical"),
          labels("physical"),
          labels("difference"),
          t("status"),
          t("date"),
        ]}
      >
        {state.counts.map((count) => {
          const i = state.ingredients.find((i) => i.id === count.ingredientId);
          const unit = i?.unit ?? "";
          return (
            <tr key={count.id}>
              <th scope="row">
                {itemName(
                  lang,
                  count.ingredientId,
                  i?.name ?? count.ingredientId,
                )}
                <small>#{count.id}</small>
              </th>
              <td>{quantity(lang, count.theoretical, unit)}</td>
              <td>{quantity(lang, count.physical, unit)}</td>
              <td>
                <SignedQuantity
                  lang={lang}
                  value={count.difference}
                  unit={unit}
                />
              </td>
              <td>{term(lang, count.status)}</td>
              <td>{dateLabel(lang, count.businessDay)}</td>
            </tr>
          );
        })}
      </DataTable>
    </Section>
  );
}

function WasteRecords({
  lang,
  title,
  rows,
  empty,
}: {
  lang: Language;
  title: string;
  rows: State["wastes"];
  empty?: ReactNode;
}) {
  const t = translator(lang),
    labels = inventoryText(lang);
  return (
    <div className="inventory-record-group">
      <div className="inventory-group-title">
        <h3>{title}</h3>
        <span className="status-chip">
          {labels("records")} {number(lang, rows.length)}
        </span>
      </div>
      {rows.length ? (
        <ul className="inventory-records">
          {rows.map((w) => (
            <li key={w.id}>
              <div>
                <b>{itemName(lang, w.ingredientId, w.name)}</b>
                {w.historical && <small>{w.id}</small>}
                <p className="inventory-record-note">
                  {w.historical ? term(lang, w.reason) : w.reason}
                </p>
                <time dateTime={w.date}>
                  {dateLabel(lang, w.businessDay ?? w.date)}
                </time>
              </div>
              <div>
                <SignedQuantity lang={lang} value={-w.quantity} unit={w.unit} />
                <small>{cash(lang, w.cost)}</small>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        (empty ?? <Empty>{labels("noOfficial")}</Empty>)
      )}
    </div>
  );
}

function OfficialOrders({ state, lang }: { state: State; lang: Language }) {
  const t = translator(lang),
    labels = inventoryText(lang),
    ops = strings(lang).ops;
  const historical = state.orders.filter((o) => o.historical);
  return (
    <div className="inventory-record-group">
      <h3>{t("orders")}</h3>
      {historical.length ? (
        <ul className="inventory-history-orders">
          {historical.map((order) => (
            <li key={order.id}>
              <div>
                <b>#{String(order.id).padStart(3, "0")}</b>
                <time dateTime={order.createdAt}>
                  {dateLabel(lang, order.createdAt)} ·{" "}
                  {dateLabel(lang, order.createdAt, true)}
                </time>
                <small>
                  {order.mode === "mesa" ? `${ops.table} ${order.table}` : ops.takeaway}
                  {" · "}{term(lang, order.status)}
                </small>
                <strong>{t("total")} {cash(lang, order.total)}</strong>
              </div>
              <ul>
                {order.items.map((item) => (
                  <li key={item.productId}>
                    {number(lang, item.quantity)} ×{" "}
                    {itemName(lang, item.productId, item.name)}
                    {" · "}{cash(lang, item.price)}/{t("unit")}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{labels("noOfficial")}</Empty>
      )}
    </div>
  );
}

function formattedPrice(lang: Language, price: Price, ingredient?: Ingredient) {
  const unit = ingredient?.unit ?? "unid";
  if (unit === "g") return cash(lang, price.unitCost * 1000) + "/kg";
  if (unit === "ml") return cash(lang, price.unitCost * 1000) + "/L";
  return cash(lang, price.unitCost) + "/" + translator(lang)("unit");
}

function SupplierPrices({
  state,
  lang,
  officialOnly = false,
}: {
  state: State;
  lang: Language;
  officialOnly?: boolean;
}) {
  const labels = inventoryText(lang);
  const prices = state.prices.filter(
    (p) => !officialOnly || p.origin === "paquete",
  );
  const groups = new Map<string, Price[]>();
  for (const row of prices) {
    const items = groups.get(row.ingredientId) ?? [];
    items.push(row);
    groups.set(row.ingredientId, items);
  }
  return (
    <div className="inventory-prices">
      {!groups.size && <Empty>{labels("noOfficial")}</Empty>}
      {[...groups]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, rows]) => {
          const ingredient = state.ingredients.find((i) => i.id === id);
          const sorted = rows.sort(
            (a, b) => Date.parse(b.date) - Date.parse(a.date),
          );
          return (
            <div className="inventory-record-group" key={id}>
              <h3>{itemName(lang, id, ingredient?.name ?? id)}</h3>
              <ul className="inventory-records">
                {sorted.map((p, index) => {
                  const prior = sorted
                    .slice(index + 1)
                    .find((other) => other.supplierId === p.supplierId);
                  const highlight =
                    p.id === "PH-04" ||
                    (id === "INS-01" &&
                      p.origin === "registrado" &&
                      prior?.id === "PH-03" &&
                      p.unitCost > prior.unitCost);
                  return (
                    <li
                      key={p.id}
                      className={highlight ? "inventory-price-feature" : ""}
                    >
                      <div>
                        {highlight && <b>{labels("beefIncrease")}</b>}
                        {p.origin === "paquete" && <small>{p.id}</small>}
                        <span>{supplierName(state, p.supplierId)}</span>
                        <time dateTime={p.date}>
                          {dateLabel(lang, p.date)} ·{" "}
                          {labels(
                            p.origin === "paquete"
                              ? "packagePrice"
                              : "recordedPrice",
                          )}
                        </time>
                        {p.origin === "paquete" && (
                          <small>{priceNote(lang, p.id, p.note)}</small>
                        )}
                      </div>
                      <strong>
                        {highlight && prior && (
                          <>
                            <span className="inventory-unit-price">
                              {formattedPrice(lang, prior, ingredient)}
                            </span>{" "}
                            <span aria-hidden="true">→</span>{" "}
                          </>
                        )}
                        <span className="inventory-unit-price">
                          {formattedPrice(lang, p, ingredient)}
                        </span>
                      </strong>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
    </div>
  );
}

function OfficialHistory({ state, lang }: { state: State; lang: Language }) {
  const labels = inventoryText(lang);
  return (
    <Section
      title={labels("history")}
      subtitle={labels("historyNote")}
      className="inventory-history"
    >
      <OfficialOrders state={state} lang={lang} />
      <WasteRecords
        lang={lang}
        title={translator(lang)("waste")}
        rows={state.wastes.filter((w) => w.historical)}
      />
      <div className="inventory-record-group">
        <h3>{labels("prices")}</h3>
        <SupplierPrices state={state} lang={lang} officialOnly />
      </div>
    </Section>
  );
}

function WasteHistory({
  state,
  lang,
  today,
  offline,
  openForm,
}: {
  state: State;
  lang: Language;
  today: State["wastes"];
  offline: boolean;
  openForm: OpenForm;
}) {
  const t = translator(lang),
    labels = inventoryText(lang);
  const prior = state.wastes.filter(
    (w) =>
      !w.historical && (w.businessDay ?? dayOf(w.date)) !== state.businessDay,
  );
  return (
    <Section title={t("waste")}>
      <WasteRecords
        lang={lang}
        title={labels("today")}
        rows={today}
        empty={
          <Example
            lang={lang}
            text={labels("wasteEmpty")}
            sample={labels("wasteExample")}
            action={
              <button
                className="ui-button"
                disabled={offline || !state.ingredients.length}
                onClick={() => openForm("waste")}
              >
                <Minus aria-hidden="true" /> {t("logWaste")}
              </button>
            }
          />
        }
      />
      <WasteRecords
        lang={lang}
        title={labels("official")}
        rows={state.wastes.filter((w) => w.historical)}
      />
      {prior.length > 0 && (
        <WasteRecords lang={lang} title={labels("previous")} rows={prior} />
      )}
    </Section>
  );
}

function PurchaseList({
  state,
  lang,
  onReceive,
  offline,
  openForm,
}: {
  state: State;
  lang: Language;
  onReceive: (id: number) => void;
  offline: boolean;
  openForm: OpenForm;
}) {
  const t = translator(lang),
    labels = inventoryText(lang);
  return (
    <Section title={t("purchases")} subtitle={t("purchaseHelp")}>
      {!state.purchases.length ? (
        <Example
          lang={lang}
          text={labels("purchaseEmpty")}
          sample={labels("purchaseExample")}
          action={
            <button
              className="ui-button ui-primary"
              disabled={offline || !state.ingredients.length}
              onClick={() => openForm("purchase")}
            >
              <Plus aria-hidden="true" /> {t("newPurchase")}
            </button>
          }
        />
      ) : (
        state.purchases.map((p) => (
          <article className="adm-purchase inventory-purchase" key={p.id}>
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
              <ol
                className="inventory-purchase-steps"
                aria-label={labels("progress")}
              >
                <li
                  aria-current={p.status === "Pendiente" ? "step" : undefined}
                >
                  {p.status === "Recibida" && (
                    <Check size={16} aria-hidden="true" />
                  )}
                  {term(lang, "Pendiente")}
                </li>
                <li aria-current={p.status === "Recibida" ? "step" : undefined}>
                  {p.status === "Recibida" ? (
                    <PackageCheck size={16} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={16} aria-hidden="true" />
                  )}
                  {term(lang, "Recibida")}
                </li>
              </ol>
              {p.status !== "Pendiente" && p.status !== "Recibida" && (
                <span className="status-chip">{term(lang, p.status)}</span>
              )}
            </header>
            <div className="adm-list">
              {p.items.map((i) => (
                <div key={i.ingredientId} className="adm-list-row">
                  <span>
                    <strong>{itemName(lang, i.ingredientId, i.name)}</strong>
                    <small>
                      {t("supplier")} · {supplierName(state, i.supplierId)}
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
                <strong>
                  {t("total")} · {cash(lang, p.total)}
                </strong>
                <p>
                  {p.reason === noPurchaseReason ? labels("noPurchaseReason") : p.reason}
                </p>
                {p.receivedAt && (
                  <small>
                    {term(lang, "Recibida")} · {dateLabel(lang, p.receivedAt)}
                  </small>
                )}
              </div>
              {p.status === "Pendiente" && (
                <button
                  className="ui-button ui-primary"
                  disabled={offline}
                  onClick={() => onReceive(p.id)}
                >
                  <PackageCheck aria-hidden="true" /> {labels("receive")}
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
  ingredientId,
  lang,
  state,
  actions,
  onClose,
}: { kind: FormKind; ingredientId?: string; onClose: () => void } & PageProps) {
  const [id, setId] = useState(ingredientId ?? state.ingredients[0].id),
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
          reason = String(data.get("reason") ?? "");
        if (waste)
          await actions.registrarMerma({ ingredientId: id, quantity, reason });
        else
          await actions.crearCompra({
            items: [{ ingredientId: id, quantity }],
            reason: reason.trim() || noPurchaseReason,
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
      <ReasonField lang={lang} optional={!waste} />
    </Modal>
  );
}
export function Inventory(props: PageProps) {
  const { state, lang, actions, offline, inventoryTab: tab = "stock" } = props;
  const t = translator(lang),
    labels = inventoryText(lang);
  const [onlyLow, setOnlyLow] = useState(false);
  const [form, setForm] = useState<{
    kind: FormKind;
    ingredientId?: string;
  } | null>(null);
  const [receiving, setReceiving] = useState<number | null>(null);
  const setTab = (id: Tab) => {
    location.hash = id === "stock" ? "#inventory" : `#inventory/${id}`;
  };
  const openForm: OpenForm = (kind, ingredientId) =>
    setForm({ kind, ingredientId });
  const todayWastes = state.wastes.filter(
    (w) =>
      !w.historical && (w.businessDay ?? dayOf(w.date)) === state.businessDay,
  );
  const counts: Record<Tab, number> = {
    stock: state.alerts.length,
    moves: state.movements.filter(
      (m) => dayOf(m.createdAt) === state.businessDay,
    ).length,
    waste: todayWastes.length,
    purchases: state.purchases.filter((p) => p.status === "Pendiente").length,
  };
  const writeUnavailable = offline || !state.ingredients.length;
  return (
    <>
      <Heading title={t("inventory")} description={t("inventoryIntro")}>
        <button
          className="ui-button"
          disabled={writeUnavailable}
          onClick={() => openForm("waste")}
        >
          <Minus aria-hidden="true" /> {t("logWaste")}
        </button>
        <button
          className="ui-button ui-primary"
          disabled={writeUnavailable}
          onClick={() => openForm("purchase")}
        >
          <Plus aria-hidden="true" /> {t("newPurchase")}
        </button>
      </Heading>
      <div
        className="inventory-summary"
        role="group"
        aria-label={labels("summary")}
      >
        {tabs.map(({ id, icon: Icon, summary }) => (
          <button
            key={id}
            type="button"
            className="ui-button inventory-stat"
            onClick={() => {
              if (id === "stock") setOnlyLow(true);
              setTab(id);
            }}
          >
            <Icon aria-hidden="true" />
            <strong>{number(lang, counts[id])}</strong>
            <span>{summary === "low" ? t("low") : labels(summary)}</span>
            <ArrowRight aria-hidden="true" />
          </button>
        ))}
      </div>
      <nav className="adm-tabs inventory-tabs" aria-label={t("inventory")}>
        {tabs.map(({ id, icon: Icon, summary }) => (
          <button
            type="button"
            className="ui-button ui-segment"
            aria-pressed={tab === id}
            aria-label={t(id)}
            aria-describedby={counts[id] ? "inventory-count-" + id : undefined}
            onClick={() => setTab(id)}
            key={id}
          >
            <Icon aria-hidden="true" />
            {t(id)}
            {counts[id] > 0 && (
              <span
                className="adm-count"
                id={"inventory-count-" + id}
                aria-label={
                  number(lang, counts[id]) +
                  " · " +
                  (summary === "low" ? t("low") : labels(summary))
                }
              >
                {number(lang, counts[id])}
              </span>
            )}
          </button>
        ))}
      </nav>
      {tab === "stock" && (
        <StockTable
          state={state}
          lang={lang}
          offline={offline}
          onlyLow={onlyLow}
          setOnlyLow={setOnlyLow}
          openForm={openForm}
        />
      )}
      {tab === "moves" && (
        <>
          <MovementTimeline state={state} lang={lang} today={counts.moves} />
          <OfficialHistory state={state} lang={lang} />
          <CountHistory state={state} lang={lang} />
        </>
      )}
      {tab === "waste" && (
        <WasteHistory
          state={state}
          lang={lang}
          today={todayWastes}
          offline={offline}
          openForm={openForm}
        />
      )}
      {tab === "purchases" && (
        <>
          <PurchaseSuggestion state={state} lang={lang} />
          <PurchaseList
            state={state}
            lang={lang}
            onReceive={setReceiving}
            offline={offline}
            openForm={openForm}
          />
          <Section title={labels("prices")} subtitle={labels("pricesSummary")}>
            <SupplierPrices state={state} lang={lang} />
          </Section>
        </>
      )}
      {form && <StockForm {...props} {...form} onClose={() => setForm(null)} />}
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
          <span className="status-chip is-amber">
            <ArrowDownLeft size={15} aria-hidden="true" />
            {t("pendingReceive")}
          </span>
        </Modal>
      )}
    </>
  );
}
