import { operationKey } from "../shared/operations.js";

export type Mode = "mesa" | "llevar";
export const LAST_TABLE = 14;
export const MAX_ORDER_QUANTITY = 10_000_000;

export function isSelectableTable(table: number) {
  return Number.isInteger(table) && table >= 1 && table <= LAST_TABLE;
}

export interface Draft {
  cart: Record<string, number>;
  table: number;
  mode: Mode;
  orderKey: string;
}
const storageKey = "valle-draft";
export function newDraft(table = 3): Draft {
  return { cart: {}, table, mode: "mesa", orderKey: operationKey() };
}
export function readDraft(): Draft {
  try {
    const draft: Draft = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "null",
    );
    if (
      draft &&
      ["mesa", "llevar"].includes(draft.mode) &&
      Number.isInteger(draft.table) &&
      draft.table > 0 &&
      draft.table <= 50 && // Incluye borradores previos al cambio del selector.
      typeof draft.orderKey === "string" &&
      draft.orderKey &&
      draft.cart &&
      typeof draft.cart === "object" &&
      !Array.isArray(draft.cart) &&
      Object.entries(draft.cart).every(
        ([id, n]) => /^PROD-\d+$/.test(id) && Number.isInteger(n) && n > 0,
      )
    )
      return draft;
  } catch {
    /* Una pestaña sin almacenamiento sigue funcionando en memoria. */
  }
  return newDraft();
}
export function saveDraft(draft: Draft) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(draft));
  } catch {
    /* El navegador puede desactivar almacenamiento. */
  }
}
