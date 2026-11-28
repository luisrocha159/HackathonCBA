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
export const priceHistory = [
  ["PH-01", "INS-01", "PROV-01", "2026-11-06", 460],
  ["PH-02", "INS-01", "PROV-01", "2026-11-13", 480],
  ["PH-03", "INS-01", "PROV-01", "2026-11-20", 480],
  // PH-04 es un evento de la demo: se conserva como referencia, no se activa al iniciar.
  ["PH-04", "INS-01", "PROV-01", "2026-11-27", 560],
  ["PH-05", "INS-03", "PROV-03", "2026-11-10", 55],
  ["PH-06", "INS-03", "PROV-03", "2026-11-20", 60],
  ["PH-07", "INS-04", "PROV-04", "2026-11-12", 8500],
  ["PH-08", "INS-04", "PROV-04", "2026-11-22", 9000],
  ["PH-09", "INS-10", "PROV-02", "2026-11-15", 160],
  ["PH-10", "INS-11", "PROV-06", "2026-11-15", 72],
];
export const historicalOrders = [
  {
    id: 98,
    mode: "mesa",
    table: 2,
    at: "2026-11-27T13:10:00-04:00",
    items: [
      { productId: "PROD-01", quantity: 2 },
      { productId: "PROD-04", quantity: 2 },
    ],
  },
  {
    id: 99,
    mode: "llevar",
    table: null,
    at: "2026-11-27T13:25:00-04:00",
    items: [{ productId: "PROD-02", quantity: 2 }],
  },
  {
    id: 100,
    mode: "mesa",
    table: 4,
    at: "2026-11-27T13:40:00-04:00",
    items: [{ productId: "PROD-03", quantity: 3 }],
  },
];
export const demoOrders = [
  {
    id: 101,
    mode: "mesa",
    table: 3,
    items: [
      { productId: "PROD-01", quantity: 6 },
      { productId: "PROD-04", quantity: 4 },
    ],
  },
  {
    id: 102,
    mode: "llevar",
    items: [
      { productId: "PROD-01", quantity: 4 },
      { productId: "PROD-03", quantity: 4 },
      { productId: "PROD-05", quantity: 2 },
    ],
  },
  {
    id: 103,
    mode: "mesa",
    table: 1,
    items: [
      { productId: "PROD-03", quantity: 2 },
      { productId: "PROD-04", quantity: 2 },
      { productId: "PROD-05", quantity: 2 },
    ],
  },
];
export const historicalWastes = [
  ["MER-01", "2026-11-22", "INS-07", 250, "Tomate sobremaduro"],
  ["MER-02", "2026-11-23", "INS-08", 180, "Capas externas dañadas"],
  ["MER-03", "2026-11-24", "INS-10", 350, "Recambio de aceite quemado"],
  ["MER-04", "2026-11-25", "INS-04", 2, "Huevos quebrados en recepción"],
  ["MER-05", "2026-11-26", "INS-11", 400, "Naranjas con daño en cáscara"],
  ["MER-06", "2026-11-27", "INS-01", 180, "Recorte de nervios y grasa"],
];
