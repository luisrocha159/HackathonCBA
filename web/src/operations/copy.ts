import { strings, cash, dateLabel, number, type Language } from "../i18n";
export type { Language };
export const copy = { es: strings("es").ops, en: strings("en").ops };
export type Labels = typeof copy.es;
export const cashCopy = {
  es: {
    ticketPending: "Comanda por asignar",
    latestTicket: "Último pedido",
    discardDraft: "Borrar pedido",
    clearItems: "Quitar todo",
    draftActions: "Opciones del pedido",
    removeItem: "Quitar",
  },
  en: {
    ticketPending: "Ticket number pending",
    latestTicket: "Last order",
    discardDraft: "Clear draft order",
    clearItems: "Remove all",
    draftActions: "Order options",
    removeItem: "Remove",
  },
};
export const stationStates = ["Pendiente", "En preparación", "Listo"] as const;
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
