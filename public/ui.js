export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const bs = (v) =>
  new Intl.NumberFormat("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v || 0);
export const num = (v) =>
  new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1 }).format(v || 0);
export const date = (v) =>
  new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeZone: /^\d{4}-\d{2}-\d{2}$/.test(v) ? "UTC" : "America/La_Paz",
  }).format(new Date(v));
export const time = (v) =>
  new Intl.DateTimeFormat("es-BO", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/La_Paz",
  }).format(new Date(v));
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  orders: "M8 3h8l1 3h3v15H4V6h3l1-3zM8 10h8M8 14h8M8 18h5",
  kitchen:
    "M6 11a4 4 0 0 1-1-8 4 4 0 0 1 7-1 4 4 0 0 1 7 1 4 4 0 0 1-1 8v10H6V11zM6 16h12",
  drink: "M5 3h14l-2 18H7L5 3zM6 8h12M12 8l3-7",
  box: "m12 2 10 5v10l-10 5-10-5V7l10-5zM2 7l10 5 10-5M12 12v10M7 4.5l10 5",
  chart: "M4 3v18h17M8 16v-5M13 16V7M18 16V4",
  spark:
    "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3zM20 2v4M18 4h4",
  cart: "M2 3h3l3 12h11l3-9H6M9 20h.01M18 20h.01",
  play: "m9 5 11 7-11 7V5z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "m5 12 4 4L19 6",
  clock: "M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  down: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  logout: "M9 3H3v18h6M9 12h13m-5-5 5 5-5 5",
  search: "m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  chevron: "m9 5 7 7-7 7",
  close: "m6 6 12 12M6 18 18 6",
  refresh: "M20 7V2l-3 3a9 9 0 1 0 3 12M20 2h-5",
  warning: "m12 3 10 18H2L12 3zM12 9v5M12 17h.01",
  wallet: "M3 6h17v15H3V3h14M15 11h7v5h-7z",
  leaf: "M20 3q3 16-10 17Q-1 12 7 6q5-4 13-3zM5 21 17 8",
  people:
    "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3M13 3a4 4 0 1 1 0 8M22 21v-3a4 4 0 0 0-4-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  info: "M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  menu: "M3 6h18M3 12h18M3 18h18",
};
export const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.grid}"/></svg>`;
export const badge = (text, type = "") =>
  `<span class="badge ${type || { Pendiente: "amber", "En preparación": "blue", Listo: "green", Entregado: "muted", Cancelado: "red", Aprobada: "green", Rechazada: "red", Recibida: "green" }[text] || "muted"}">${esc(text)}</span>`;
export const empty = (title, text, action = "") =>
  `<div class="empty">${icon("leaf")}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
export const btn = (label, action, cls = "secondary", attrs = "") =>
  `<button class="button ${cls}" data-action="${action}" ${attrs}>${label}</button>`;
export const title = (heading, subtitle, action = "") =>
  `<div class="page-heading"><div><h1>${heading}</h1><p>${subtitle}</p></div>${action}</div>`;
export const ingredientOptions = (state) =>
  state.ingredients
    .map((i) => `<option value="${i.id}">${esc(i.name)} (${i.unit})</option>`)
    .join("");
export const food = (p) =>
  p.area === "Cocina"
    ? `<img src="/assets/plate.svg" alt="" class="food-image ${p.art}">`
    : `<div class="drink-art ${p.art}">${p.art === "juice" ? '<span class="orange-disc"></span><span class="glass"><i></i></span>' : '<span class="bottle"><i>El Valle</i></span>'}</div>`;
