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
export interface Recommendation {
  type: "compras" | "demanda" | "anomalías" | "precios";
  id: number;
  businessDay: string;
  status: string;
  createdAt: string;
  reviewNote: string | null;
  data: {
    snapshot: [string, number, number][];
    purchaseSnapshot: number[];
    takeawayShare: number;
    businessDay: string;
    model: string;
    horizon: number;
    total: number;
    warning: string;
    method: string;
    traditionalMethod: string;
    forecast: Forecast;
    items: RecommendationLine[];
  };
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
