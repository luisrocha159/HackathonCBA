import { createContext, useContext } from "react";
import type { RestaurantActions } from "../data/api";
import type { State } from "../types";
import type { Language } from "./messages";
export type AdminView =
  "panel" | "inventory" | "costs" | "intelligence" | "demo";
export interface AdminProps {
  view: AdminView;
  state: State;
  lang: Language;
  actions: RestaurantActions;
  offline: boolean;
  compact?: boolean;
}
export type PageProps = Omit<AdminProps, "view">;

export const AdminStatus = createContext({ offline: false, saved: () => {} });
export const useAdminStatus = () => useContext(AdminStatus);
