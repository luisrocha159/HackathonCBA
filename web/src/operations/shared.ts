import type { State } from "../types";
import type { Language } from "./copy";

export interface OperationProps {
  state: State;
  lang: Language;
  compact?: boolean;
  mutate: (path: string, body?: object) => Promise<any>;
}
export type Product = State["products"][number];
export type Ticket = State["tickets"][number];
export type Order = State["orders"][number];
