import { priceRows, saleRows, wasteRows } from "./reference.js";

// Transcripción del paquete oficial. Importes internos en diezmilésimas de Bs.
export const BUSINESS_DAY = "2026-11-28";
export const suppliers = [
  ["PROV-01", "Frigorífico del Valle"],
  ["PROV-02", "Abarrotes Central"],
  ["PROV-03", "Agrícola Quillacollo"],
  ["PROV-04", "Avícola Tunari"],
  ["PROV-05", "Panadería La Espiga"],
  ["PROV-06", "Frutas del Trópico"],
  ["PROV-07", "Embotelladora Boliviana"],
  ["PROV-08", "EcoEmpaques SRL"],
];
export const ingredients = [
  ["INS-01", "Carne de res", "g", "PROV-01", 480, 2500, 1500],
  ["INS-02", "Arroz blanco", "g", "PROV-02", 80, 5000, 2000],
  ["INS-03", "Papa blanca", "g", "PROV-03", 60, 6000, 2500],
  ["INS-04", "Huevo fresco de granja", "unid", "PROV-04", 9000, 60, 24],
  ["INS-05", "Pan molido", "g", "PROV-05", 140, 2000, 800],
  ["INS-06", "Pan marraqueta", "unid", "PROV-05", 12000, 30, 12],
  ["INS-07", "Tomate fresco", "g", "PROV-03", 80, 2500, 1000],
  ["INS-08", "Cebolla roja", "g", "PROV-03", 70, 2000, 800],
  ["INS-09", "Locoto fresco", "g", "PROV-03", 150, 600, 200],
  ["INS-10", "Aceite vegetal", "ml", "PROV-02", 160, 4000, 1500],
  ["INS-11", "Naranja fresca", "g", "PROV-06", 72, 3500, 2000],
  ["INS-12", "Soda botella 500 ml", "unid", "PROV-07", 45000, 48, 20],
  ["INS-13", "Envase desechable", "unid", "PROV-08", 8000, 100, 30],
];
export const products = [
  [
    "PROD-01",
    "Silpancho Clásico",
    "Cochabambino, con huevo y sarza",
    "Cocina",
    280000,
    "classic",
  ],
  [
    "PROD-02",
    "Silpancho Especial",
    "Doble huevo y extra carne",
    "Cocina",
    350000,
    "special",
  ],
  [
    "PROD-03",
    "Trancapecho",
    "El clásico silpancho en pan",
    "Cocina",
    220000,
    "tranca",
  ],
  [
    "PROD-04",
    "Jugo de Naranja",
    "Natural, recién exprimido · 400 ml",
    "Barra",
    100000,
    "juice",
  ],
  [
    "PROD-05",
    "Soda Personal",
    "Botella de gaseosa · 500 ml",
    "Barra",
    80000,
    "soda",
  ],
];
export const recipeQuantities = [
  { 1: 140, 2: 120, 3: 180, 4: 1, 5: 30, 7: 50, 8: 30, 9: 10, 10: 35 },
  { 1: 200, 2: 120, 3: 180, 4: 2, 5: 40, 7: 50, 8: 30, 9: 10, 10: 40 },
  { 1: 110, 2: 60, 3: 80, 4: 1, 5: 25, 6: 1, 7: 30, 8: 20, 9: 5, 10: 25 },
  { 11: 500 },
  { 12: 1 },
];
export const priceHistory = priceRows.map(([id, ins, supplier, date, cost]) =>
  [id, ins, supplier, date, Math.round(Number(cost) * 10000)]
);
export const historicalWastes = wasteRows.map(([id, date, ins, , quantity, , reason]) =>
  [id, date, ins, Number(quantity), reason]
);

const orders = new Map();
for (const [id, localTime, mode, productId, quantity, , , status] of saleRows) {
  if (!orders.has(id)) {
    orders.set(id, {
      id: Number(id.slice(4)),
      mode: mode === "Para llevar" ? "llevar" : "mesa",
      table: mode === "Para llevar" ? null : Number(mode.split(" ")[1]),
      at: localTime.replace(" ", "T") + ":00-04:00",
      referenceStatus: status,
      items: [],
    });
  }
  orders.get(id).items.push({ productId, quantity: Number(quantity) });
}
export const historicalOrders = [...orders.values()].filter((o) => o.at.slice(0, 10) < BUSINESS_DAY);
export const demoOrders = [...orders.values()].filter((o) => o.at.slice(0, 10) === BUSINESS_DAY);
