import type { State } from "../types";
import type { Language } from "./copy";

import type { RestaurantActions } from "../data/api";
export interface OperationProps {
  state: State;
  lang: Language;
  compact?: boolean;
  actions: RestaurantActions;
  offline: boolean;
}
export type Product = State["products"][number];
export type Ticket = State["tickets"][number];
export type Order = State["orders"][number];
