import { strings, cash, dateLabel, number, type Language } from "../i18n";
export type { Language };
export const copy = { es: strings("es").ops, en: strings("en").ops };
export type Labels = typeof copy.es;
export const cashCopy = {
  es: {
    shiftOrders: "Comandas del turno",
    discardDraft: "Borrar pedido",
    clearItems: "Quitar todo",
    draftActions: "Opciones del pedido",
    removeItem: "Quitar",
    readyForDelivery: "Listo para entregar",
    deliverFromNotice: "Aceptar y entregar",
    tablesToCollect: (count: number) => count === 1 ? "1 mesa" : `${number("es", count)} mesas`,
    takeawaysToCollect: (count: number) => `${number("es", count)} para llevar`,
    noPendingCollections: "Sin pedidos entregados por cobrar",
    tableDelivery: "Por entregar",
    tablePayment: "Por cobrar",
  },
  en: {
    shiftOrders: "Shift tickets",
    discardDraft: "Clear draft order",
    clearItems: "Remove all",
    draftActions: "Order options",
    removeItem: "Remove",
    readyForDelivery: "Ready for handoff",
    deliverFromNotice: "Accept and mark delivered",
    tablesToCollect: (count: number) => count === 1 ? "1 table" : `${number("en", count)} tables`,
    takeawaysToCollect: (count: number) => `${number("en", count)} takeaway`,
    noPendingCollections: "No delivered orders awaiting payment",
    tableDelivery: "Awaiting delivery",
    tablePayment: "Awaiting payment",
  },
};
export const stationStates = ["Pendiente", "En preparación", "Listo"] as const;
export const spokenTicket = {
  es: { order: "Pedido número", unit: "unidad", units: "unidades" },
  en: { order: "Order number", unit: "unit", units: "units" },
};
export function statusName(text: Labels, status: string) {
  const names: Record<string, string> = {
    Pendiente: text.pending,
    "En preparación": text.working,
    Listo: text.ready,
    Entregado: text.deliveredState,
    Cancelado: text.cancelledState,
  };
  return names[status] ?? status;
}
export function productName(
  text: Labels,
  product: { productId?: string; id?: string; name: string },
) {
  return (
    text.productNames[
      Number((product.productId ?? product.id)?.slice(-2)) - 1
    ] ?? product.name
  );
}
export function destination(
  text: Labels,
  order: { mode: string; table: number | null },
) {
  return order.mode === "mesa" ? text.table + " " + order.table : text.takeaway;
}

export const money = (value: number, lang: Language) => cash(lang, value);
export const boliviaTime = (date: string, lang: Language) =>
  dateLabel(lang, date, true);
export const boliviaDate = (date: string, lang: Language) => dateLabel(lang, date);
export const quantityText = (value: number, lang: Language) => number(lang, value);
