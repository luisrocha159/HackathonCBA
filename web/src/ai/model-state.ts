import seed from "./assumptions.json" with { type: "json" };
import type {
  Ingredient,
  Item,
  Order,
  Product,
  PurchaseLine,
  RecipeLine,
  State,
} from "../types.ts";

export interface ModelState {
  businessDay: string;
  orders: (Pick<Order, "businessDay" | "status" | "mode" | "createdAt"> & {
    items: Pick<Item, "productId" | "quantity" | "area">[];
  })[];
  products: (Pick<
    Product,
    | "id"
    | "name"
    | "area"
    | "price"
    | "exactCost"
    | "exactBaseCost"
    | "baseMargin"
  > & {
    recipe: Pick<RecipeLine, "ingredientId" | "quantity">[];
  })[];
  ingredients: Pick<
    Ingredient,
    | "id"
    | "name"
    | "unit"
    | "stock"
    | "minStock"
    | "unitCost"
    | "baseUnitCost"
    | "supplierId"
  >[];
  purchases: {
    id: number;
    status: string;
    items: Pick<PurchaseLine, "ingredientId" | "quantity">[];
  }[];
  closedDays?: string[];
  prices?: Pick<
    State["prices"][number],
    "date" | "ingredientId" | "unitCost" | "referenceOnly"
  >[];
  salePrices?: {
    id: number;
    productId: string;
    exactCost?: number;
    createdAt: string;
  }[];
  wastes?: (Pick<
    State["wastes"][number],
    "date" | "ingredientId" | "quantity"
  > & { id?: string; businessDay?: string })[];
  assumptions?: { key: string; value: number }[];
  counts?: {
    id: number;
    ingredientId: string;
    physical: number;
    theoretical: number;
    difference: number;
    unitCost: number;
    businessDay: string;
    createdAt: string;
    status: string;
  }[];
}
export function parameters(state: ModelState) {
  const values = new Map(seed.map(({ key, value }) => [key, value]));
  for (const { key, value } of state.assumptions ?? []) values.set(key, value);
  return (key: string) => {
    const value = values.get(key);
    if (value === undefined || !Number.isFinite(value))
      throw new Error("Supuesto faltante: " + key);
    return value;
  };
}
const DAY = 86_400_000;
const boliviaOffset = 4 * 3_600_000;
export function localDateTime(timestamp: string | number) {
  const time =
    typeof timestamp === "number"
      ? timestamp
      : Date.parse(
          timestamp.length === 10 ? timestamp + "T00:00:00-04:00" : timestamp,
        );
  return new Date(time - boliviaOffset).toISOString().slice(0, 19);
}
export function addDays(day: string, n: number) {
  return new Date(Date.parse(day + "T12:00:00Z") + n * DAY)
    .toISOString()
    .slice(0, 10);
}
export function weekendExposure(day: string, weekend: number) {
  const weekday = new Date(day + "T12:00:00Z").getUTCDay();
  return weekday === 0 || weekday === 6 ? weekend : 1;
}
export function serviceTime(state: ModelState, at?: string) {
  if (at) {
    if (localDateTime(at).slice(0, 10) !== state.businessDay)
      throw new RangeError("La hora debe corresponder a la jornada.");
    return at;
  }
  const now = localDateTime(Date.now());
  // The official demo can be replayed on another calendar date.
  const clock = now.startsWith(state.businessDay) ? now.slice(11) : "00:00:00";
  const clocks = [clock];
  for (const order of state.orders)
    if (order.businessDay === state.businessDay)
      clocks.push(localDateTime(order.createdAt).slice(11));
  for (const count of state.counts ?? [])
    if (count.businessDay === state.businessDay)
      clocks.push(localDateTime(count.createdAt).slice(11));
  for (const waste of state.wastes ?? [])
    if (
      serviceStamp(waste.date, waste.businessDay).startsWith(state.businessDay)
    )
      clocks.push(localDateTime(waste.date).slice(11));
  return state.businessDay + "T" + clocks.sort().at(-1) + "-04:00";
}
export function serviceStamp(at: string, day?: string) {
  const local = localDateTime(at);
  return day ? day + local.slice(10) : local;
}
export function profileFraction(time: string, get: (key: string) => number) {
  const [hour, minute, second] = localDateTime(time)
    .slice(11)
    .split(":")
    .map(Number);
  const start = get("profile." + hour);
  return (
    start +
    (get("profile." + Math.min(23, hour + 1)) - start) *
      (minute / 60 + second / 3600)
  );
}
