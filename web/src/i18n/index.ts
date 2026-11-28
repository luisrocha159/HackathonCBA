import es from "./es.ts";
import en from "./en.ts";
import type { Lang } from "../types.ts";

type Dictionary = typeof es;
const dictionaries: Record<Lang, Dictionary> = { es, en };
export const strings = (lang: Lang) => dictionaries[lang];
export type Language = Lang;
export type Message = keyof Dictionary["admin"];
export const translator = (lang: Lang) => (key: Message) =>
  strings(lang).admin[key];
export {
  cash,
  number,
  measure,
  reportedUsd,
  quantity,
  pct,
  dateLabel,
  percentagePoints,
} from "./format.ts";
export { itemName, term, priceNote, auditDetail } from "./catalog.ts";
