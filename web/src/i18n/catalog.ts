import type { Lang as Language } from "../types.ts";

const catalog: Record<string, string> = {
  "INS-01": "Beef",
  "INS-02": "White rice",
  "INS-03": "White potatoes",
  "INS-04": "Farm eggs",
  "INS-05": "Breadcrumbs",
  "INS-06": "Marraqueta bread",
  "INS-07": "Fresh tomatoes",
  "INS-08": "Red onions",
  "INS-09": "Fresh locoto peppers",
  "INS-10": "Vegetable oil",
  "INS-11": "Fresh oranges",
  "INS-12": "Bottled soda 500 ml",
  "INS-13": "Takeaway container",
  "PROD-01": "Classic Silpancho",
  "PROD-02": "Special Silpancho",
  "PROD-03": "Trancapecho",
  "PROD-04": "Orange juice",
  "PROD-05": "Personal soda",
};
const vocabulary: Record<string, string> = {
  ajuste: "Adjustment",
  conteo: "Physical count",
  supuesto: "Assumption",
  Pendiente: "Pending",
  "En preparación": "Preparing",
  Listo: "Ready",
  Entregado: "Delivered",
  Cancelado: "Cancelled",
  Recibida: "Received",
  Aprobada: "Approved",
  Rechazada: "Rejected",
  Baja: "Low",
  Media: "Medium",
  Moderada: "Moderate",
  Hoy: "Today",
  "Próxima jornada": "Next shift",
  Cocina: "Kitchen",
  Barra: "Bar",
  caja: "Checkout",
  sistema: "System",
  admin: "Admin",
  "IA local": "Local AI",
  inicialización: "Initialization",
  restauración: "Scenario restored",
  pedido: "Order",
  precio: "Price change",
  comanda: "Ticket",
  cobro: "Payment",
  entrega: "Delivery",
  cancelación: "Cancellation",
  merma: "Waste",
  compra: "Purchase",
  recepción: "Delivery received",
  recomendación: "Recommendation",
  "revisión IA": "AI review",
  "cierre de jornada": "Shift closed",
  venta: "Sale",
  mesa: "dine-in",
  llevar: "takeaway",
  efectivo: "cash",
  tarjeta: "card",
  "Paquete oficial cargado. Historial no reaplicado a existencias.":
    "Official data loaded with opening stock balances.",
  "Restauración explícita del escenario inicial.": "Opening scenario restored.",
  "Tomate sobre-maduro descartado en limpieza":
    "Overripe tomatoes discarded during cleaning",
  "Descarte de capas externas dañadas": "Damaged outer layers discarded",
  "Recambio de aceite quemado en freidora": "Burnt fryer oil replaced",
  "Huevos quebrados durante recepción": "Eggs broken during delivery",
  "Naranjas con daño en cáscara": "Oranges with damaged peel",
  "Recorte de nervios y grasa no aprovechable":
    "Inedible fat and sinew trimmed",
};
export function itemName(lang: Language, id: string, original: string) {
  return lang === "en" ? catalog[id] || original : original;
}
export function term(lang: Language, value: string) {
  return lang === "en" ? vocabulary[value] || value : value;
}
export function auditDetail(lang: Language, text: string) {
  if (lang === "es") return text;
  if (vocabulary[text]) return vocabulary[text];
  return text
    .replace(
      /^(compras|precios|demanda|anomalías) (\d+) guardada para revisión\.$/,
      (_, m, id) =>
        (({
          compras: "Purchasing",
          precios: "Pricing",
          demanda: "Demand",
          anomalías: "Anomalies",
        })[m as "compras" | "precios" | "demanda" | "anomalías"] ?? m) +
        " " +
        id +
        " saved for review.",
    )
    .replace(
      /^(compras|precios|demanda|anomalías) (\d+):/,
      (_, m, id) =>
        (({
          compras: "Purchasing",
          precios: "Pricing",
          demanda: "Demand",
          anomalías: "Anomalies",
        })[m as "compras" | "precios" | "demanda" | "anomalías"] ?? m) +
        " " +
        id +
        ":",
    )
    .replace(/^Conteo (\d+) \/ propuesta (\d+)/, "Count $1 / proposal $2")
    .replace(/: físico ([-\d.]+), teórico ([-\d.]+)/, ": physical $1, book $2")
    .replace(
      /^Propuesta (\d+) generada, requiere revisión\.$/,
      "Proposal $1 generated for review.",
    )
    .replace(/^Propuesta (\d+):/, "Proposal $1:")
    .replace(/^Orden (\d+):/, "Order $1:")
    .replace(
      /(\d{4}-\d{2}-\d{2}) cerrada. Nueva jornada (\d{4}-\d{2}-\d{2})\./,
      "Closed $1. New shift $2.",
    )
    .replace(
      /En preparación|Pendiente|Listo|Entregado|Cancelado|Aprobada|Rechazada|Cocina|Barra|mesa|llevar|efectivo|tarjeta/g,
      (word) => term(lang, word),
    );
}
const historicalPriceNotes: Record<string, string> = {
  "PH-01": "46.00 Bs/kg · Beef at the start of the month",
  "PH-02": "48.00 Bs/kg · Mid-month beef price adjustment",
  "PH-03": "48.00 Bs/kg · Stable beef price",
  "PH-04": "56.00 Bs/kg · Official scenario increase (+16.67%)",
  "PH-05": "5.50 Bs/kg · White potatoes",
  "PH-06": "6.00 Bs/kg · White potatoes",
  "PH-07": "0.85 Bs/unit · Farm eggs",
  "PH-08": "0.90 Bs/unit · Farm eggs",
  "PH-09": "16.00 Bs/L · Vegetable oil",
  "PH-10": "7.20 Bs/kg · Fresh juice oranges",
};
export function priceNote(lang: Language, id: string, note: string) {
  return lang === "en" ? historicalPriceNotes[id] || note : note;
}

export const ingredientIds: Record<string, string> = {
  "Carne de res": "INS-01",
  "Arroz blanco": "INS-02",
  "Papa blanca": "INS-03",
  "Huevo fresco de granja": "INS-04",
  "Pan molido": "INS-05",
  "Pan marraqueta": "INS-06",
  "Tomate fresco": "INS-07",
  "Cebolla roja": "INS-08",
  "Locoto fresco": "INS-09",
  "Aceite vegetal": "INS-10",
  "Naranja fresca": "INS-11",
  "Soda botella 500 ml": "INS-12",
  "Envase desechable": "INS-13",
};
