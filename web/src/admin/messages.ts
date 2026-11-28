import type { Language } from "../i18n";

const costs = {
  impactTitle: ["Efecto del cambio de precio", "Impact of the price change"],
  stable: [
    "Sin cambios de costo desde la base",
    "Costs unchanged from baseline",
  ],
  editPriceHint: [
    "Usa «Actualizar precio de insumo» para registrar un cambio del proveedor.",
    "Use “Update ingredient price” to record a supplier price change.",
  ],
  increase: ["Alza de precio", "Price increase"],
  decrease: ["Baja de precio", "Price decrease"],
  per: ["por", "per"],
  costPerServing: ["Costo por porción", "Cost per serving"],
  grossMargin: ["Margen bruto", "Gross margin"],
  seePriceSuggestion: ["Ver precio sugerido", "View suggested price"],
  exactCost: ["Costo exacto por porción", "Exact cost per serving"],
  recipeCost: ["Composición del costo", "Cost composition"],
  subtotal: ["Subtotal", "Subtotal"],
  openAll: ["Abrir todas las recetas", "Open all recipes"],
  closeAll: ["Cerrar todas las recetas", "Close all recipes"],
  chartIntro: [
    "Margen bruto por producto, ordenado del mayor al menor margen actual.",
    "Gross margin by product, ordered from highest to lowest current margin.",
  ],
  editPrice: ["Actualizar precio de insumo", "Update ingredient price"],
  activePrice: ["Precio vigente", "Current purchase price"],
  newPrice: ["Precio nuevo", "New price"],
  package: ["Paquete oficial", "Official data pack"],
  beefIncrease: ["Alza de la carne", "Beef price increase"],
  recordedIncrease: ["Alza registrada", "Recorded increase"],
  noPrices: [
    "No hay precios en el historial.",
    "There are no prices in the history.",
  ],
} as const;

export const costsText = (lang: Language) => (key: keyof typeof costs) =>
  costs[key][lang === "es" ? 0 : 1];

const inventory = {
  summary: ["Resumen de inventario", "Inventory overview"],
  lowOnly: ["Solo bajo mínimo", "Below minimum only"],
  stockEmpty: [
    "Aquí aparecerán los insumos con su saldo y proveedor.",
    "Ingredients will appear here with their balances and suppliers.",
  ],
  stockExample: [
    "Tomate · 800 g disponibles · mínimo 400 g",
    "Tomatoes · 800 g on hand · 400 g minimum",
  ],
  buy: ["Comprar", "Buy"],
  actions: ["Acciones", "Actions"],
  movesToday: ["Movimientos de la jornada", "Movements this shift"],
  wasteToday: ["Mermas de la jornada", "Waste this shift"],
  pendingPurchases: ["Compras pendientes", "Pending purchases"],
  noPurchaseReason: ["Sin motivo indicado", "No reason provided"],
  moveIntro: [
    "Entradas y salidas registradas, agrupadas por fecha.",
    "Recorded stock increases and decreases, grouped by date.",
  ],
  allTypes: ["Todos los tipos", "All movement types"],
  allIngredients: ["Todos los insumos", "All ingredients"],
  clearFilters: ["Quitar filtros", "Clear filters"],
  noMatches: [
    "Ningún movimiento coincide con estos filtros.",
    "No movements match these filters.",
  ],
  orderReference: ["Pedido", "Order"],
  consumption: ["Consumo por pedido", "Order consumption"],
  wasteRecord: ["Merma", "Waste"],
  received: ["Compra recibida", "Purchase received"],
  adjustment: ["Ajuste por conteo", "Physical count adjustment"],
  returnStock: [
    "Devolución por cancelación",
    "Stock returned after cancellation",
  ],
  inflow: ["Entrada", "Stock in"],
  outflow: ["Salida", "Stock out"],
  history: ["Historial oficial del paquete", "Official data pack history"],
  historyNote: [
    "Historial oficial · ya incluido en los saldos iniciales · no modifica existencias",
    "Official history · already included in opening balances · does not change stock",
  ],
  noOfficial: [
    "No hay registros oficiales en esta vista.",
    "This view has no official records.",
  ],
  official: ["Historial oficial", "Official history"],
  today: ["De la jornada", "This shift"],
  previous: ["Jornadas anteriores", "Previous shifts"],
  records: ["Registros", "Records"],
  moveEmpty: [
    "Los pedidos, mermas, recepciones y ajustes de esta jornada aparecerán aquí.",
    "This shift’s orders, waste, receipts and adjustments will appear here.",
  ],
  moveExample: [
    "Consumo por pedido · −140 g de carne · Pedido de ejemplo",
    "Order consumption · −140 g of beef · Sample order",
  ],
  goToCash: ["Ir a Caja", "Go to Cashier"],
  wasteEmpty: [
    "El motivo, la cantidad y el costo de cada merma de la jornada aparecerán aquí.",
    "Each waste entry for this shift will appear here with its reason, quantity and cost.",
  ],
  wasteExample: [
    "Tomate · −150 g · descarte por maduración",
    "Tomatoes · −150 g · discarded when overripe",
  ],
  purchaseEmpty: [
    "Aquí aparecerán las órdenes cuando se creen o se apruebe una propuesta.",
    "Purchase orders will appear here when created or when a proposal is approved.",
  ],
  purchaseExample: [
    "Arroz blanco · 2 kg · Pendiente",
    "White rice · 2 kg · Pending",
  ],
  example: ["Ejemplo · no es un registro real", "Example · not a real record"],
  counts: ["Conteos físicos", "Physical counts"],
  physical: ["Conteo físico", "Physical count"],
  theoretical: ["Saldo antes del conteo", "Balance before count"],
  difference: ["Diferencia", "Difference"],
  prices: ["Precios de proveedores", "Supplier prices"],
  pricesSummary: [
    "Historial de precios por insumo y proveedor.",
    "Price history by ingredient and supplier.",
  ],
  packagePrice: ["Precio del paquete", "Data pack price"],
  recordedPrice: ["Precio registrado", "Recorded price"],
  beefIncrease: ["Alza de la carne", "Beef price increase"],
  receive: ["Recibir", "Receive"],
  progress: ["Pasos de la compra", "Purchase steps"],
  suggestion: ["Sugerencia del Plan del día", "Daily plan suggestion"],
  suggestionIntro: [
    "Cantidades sugeridas para la próxima jornada frente a la regla tradicional.",
    "Suggested amounts for the next shift compared with the traditional rule.",
  ],
  review: ["Revisar y aprobar", "Review and approve"],
  noSuggestion: [
    "La propuesta y la regla tradicional indican que no hace falta comprar insumos.",
    "The proposal and the traditional rule both indicate that no supplies need to be purchased.",
  ],
} as const;

export const inventoryText =
  (lang: Language) => (key: keyof typeof inventory) =>
    inventory[key][lang === "es" ? 0 : 1];

export { strings, translator, type Language, type Message } from "../i18n";
