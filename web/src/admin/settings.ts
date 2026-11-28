import type { State } from "../types";
import type { Language } from "./messages";
export type AdminView =
  "panel" | "inventory" | "costs" | "intelligence" | "demo";
export interface AdminProps {
  view: AdminView;
  state: State;
  lang: Language;
  mutate: (path: string, body?: object) => Promise<unknown>;
  compact?: boolean;
}
export type PageProps = Omit<AdminProps, "view">;
