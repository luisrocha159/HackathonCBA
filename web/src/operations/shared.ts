import type { State } from "../types";
import type { Language } from "./copy";

import type { RestaurantActions, StationState } from "../data/api";
export interface OperationProps {
  state: StationState;
  lang: Language;
  compact?: boolean;
  actions: RestaurantActions;
  offline: boolean;
}
export type Product = State["products"][number];
export type Ticket = State["tickets"][number];
export type Order = State["orders"][number];
