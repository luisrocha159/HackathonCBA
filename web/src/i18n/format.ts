import type { Lang as Language } from "../types.ts";
export const number = (lang: Language, value: number, fraction = 0) =>
  new Intl.NumberFormat(lang === "es" ? "es-BO" : "en-US", {
    useGrouping: true,
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }).format(value);
export const cash = (lang: Language, value: number, digits = 2) =>
  "Bs " + number(lang, value, digits);
export const pct = (lang: Language, value: number) =>
  number(lang, value, 1) + "%";
export function quantity(lang: Language, n: number, unit: string) {
  return (
    number(lang, n) + " " + (lang === "en" && unit === "unid" ? "units" : unit)
  );
}
export function dateLabel(lang: Language, input: string, clock = false) {
  const value = input.length === 10 ? input + "T12:00:00-04:00" : input;
  return new Intl.DateTimeFormat(lang === "es" ? "es-BO" : "en-US", {
    timeZone: "America/La_Paz",
    ...(clock
      ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
      : { day: "numeric", month: "short", year: "numeric" }),
  }).format(new Date(value));
}

export function percentagePoints(lang: Language, value: number) {
  const sign = value < 0 ? "−" : value > 0 ? "+" : "";
  return sign + number(lang, Math.abs(value), 1) + " pp";
}
