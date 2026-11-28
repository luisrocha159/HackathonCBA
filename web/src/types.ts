export type Lang = "es" | "en";
export type Role = "admin" | "caja" | "cocina" | "barra";
export type Area = "Cocina" | "Barra";
export interface RecipeLine {
  ingredientId: string;
  name: string;
  unit: string;
  quantity: number;
  baseCost: number;
  unitCost: number;
  subtotal: number;
}
export interface Product {
  id: string;
  name: string;
  description: string;
  area: Area;
  price: number;
  art: string;
  exactCost: number;
  exactBaseCost: number;
  marginDelta: number;
  unitsSold: number;
  cost: number;
  baseCost: number;
  margin: number;
  baseMargin: number;
  recipe: RecipeLine[];
}
export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  supplierId: string;
  supplier: string;
  unitCost: number;
  baseUnitCost: number;
  belowMinimum: boolean;
  stockPercent: number;
  minimumPercent: number;
  purchaseUnitCost: number;
  stock: number;
  initialStock: number;
  minStock: number;
}
export interface Item {
  productId: string;
  name: string;
  area: Area;
  quantity: number;
  price: number;
}
export interface Order {
  id: number;
  shiftNumber?: number;
  mode: "mesa" | "llevar";
  table: number | null;
  status: string;
  paid: boolean;
  paymentMethod: string | null;
  createdAt: string;
  businessDay: string;
  historical: boolean;
  officialDemo: boolean;
  total: number;
  cost: number;
  items: Item[];
  cancelReason: string | null;
}
export interface Ticket {
  id: number;
  orderId: number;
  shiftNumber?: number;
  area: Area;
  status: string;
  updatedAt: string;
  receivedAt: string;
  mode: Order["mode"];
  table: number | null;
  createdAt: string;
  items: Item[];
}
export interface Forecast {
  model: string;
  days: number;
  dates: string[];
  confidence: string;
  products: {
    id: string;
    name: string;
    observed: number;
    mean: number;
    upper: number;
    baseline: number;
  }[];
}
export interface RecommendationLine {
  id: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
  unitCost: number;
  incoming: number;
  demand: number;
  traditional: number;
  recommended: number;
  estimatedCost: number;
  priceChange: number;
  urgency: string;
  explanation: string;
}
export interface PurchaseProposal {
  snapshot: [string, number, number][];
  purchaseSnapshot: number[];
  businessDay: string;
  model: string;
  horizon: number;
  total: number;
  forecast: { products: { id: string }[] };
  items: {
    id: string;
    name: string;
    recommended: number;
    traditional: number;
    estimatedCost: number;
    unit: string;
  }[];
}
interface DecisionRecord {
  id: number;
  businessDay: string;
  status: string;
  createdAt: string;
  reviewNote: string | null;
}
export type Recommendation = DecisionRecord &
  (
    | { type: "compras"; data: PurchaseProposal }
    | {
        type: "demanda" | "precios" | "anomalías";
        data: {
          productId?: string;
          newPrice?: number;
          countId?: number;
          wasteId?: string;
        };
      }
  );
export interface Assumption {
  key: string;
  value: number;
  unit: string;
  justification: string;
  origin: "supuesto" | "paquete";
  min: number;
  max: number;
  changedAt: string;
}
export interface InventoryCount {
  id: number;
  ingredientId: string;
  physical: number;
  theoretical: number;
  difference: number;
  unitCost: number;
  businessDay: string;
  createdAt: string;
  status: "Pendiente" | "Aprobada" | "Rechazada";
}
export interface CopilotUsage {
  id: string;
  createdAt: string;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cost: number | null;
  latencyMs: number | null;
  validation: string;
  attempts?: {
    requestedModel: string;
    normalizations?: (
      "schema_aprobacion_incorrecta" | "schema_modulo_repetido"
    )[];
    model: string | null;
    reason: string;
    finishReason: string | null;
    cost: number | null;
    latencyMs: number;
    inputTokens: number | null;
    outputTokens: number | null;
    status: number | null;
  }[];
}
export interface PurchaseLine {
  ingredientId: string;
  name: string;
  unit: string;
  supplierId: string;
  quantity: number;
  unitCost: number;
  cost: number;
}
export interface State {
  version: number;
  businessDay: string;
  products: Product[];
  ingredients: Ingredient[];
  alerts: Ingredient[];
  suppliers: { id: string; name: string }[];
  orders: Order[];
  tickets: Ticket[];
  prices: {
    id: string;
    ingredientId: string;
    supplierId: string;
    date: string;
    unitCost: number;
    referenceOnly: number;
    origin: "paquete" | "registrado";
    note: string;
  }[];
  wastes: {
    businessDay?: string;
    id: string;
    ingredientId: string;
    name: string;
    unit: string;
    quantity: number;
    reason: string;
    date: string;
    historical: number;
    cost: number;
  }[];
  movements: {
    id: number;
    ingredientId: string;
    name: string;
    unit: string;
    quantity: number;
    type: string;
    reference: string;
    createdAt: string;
  }[];
  purchases: {
    id: number;
    total: number;
    items: PurchaseLine[];
    reason: string;
    status: string;
    createdAt: string;
    receivedAt: string | null;
    sourceId: number | null;
  }[];
  recommendations: Recommendation[];
  assumptions: Assumption[];
  closedDays: string[];
  counts: InventoryCount[];
  salePrices: {
    exactCost?: number;
    id: number;
    productId: string;
    oldPrice: number;
    newPrice: number;
    recommendationId: number;
    createdAt: string;
  }[];
  copilotUsage: CopilotUsage[];
  orderTimePilot?: { seconds: number; recordedAt: string } | null;
  audit: {
    id: number;
    action: string;
    detail: string;
    actor: string;
    created_at: string;
  }[];
  summary: {
    sales: number;
    collected: number;
    cost: number;
    profit: number;
    margin: number;
    active: number;
    orders: number;
  };
}
