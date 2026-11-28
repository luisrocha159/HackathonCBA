// Contrato compartido por el navegador, la función y las pruebas.
export type Language = "es" | "en";
export type Module = "demand" | "purchase" | "price" | "anomaly";
export const modules: Module[] = ["demand", "purchase", "price", "anomaly"];
export type Headlines = Record<Module, number>;
export interface Fact {
  id: string;
  key: string;
  label: string;
  value: number;
  unit: string;
  source: "postgres" | Module;
}
export interface Snapshot {
  version: number;
  summary: { sales: number };
  ingredients: {
    id: string;
    name: string;
    stock: number;
    unit: string;
    unitCost: number;
  }[];
  products: {
    id: string;
    name: string;
    exactCost: number;
    margin: number;
    price: number;
  }[];
}
export type Advice = {
  module: Module;
  action: string;
  justification: string;
  risks: string;
  requiresApproval: boolean;
};
export type Plan = { summary: string; recommendations: Advice[] };
export const factTitles = {
  es: [
    "Proyección del clásico para la próxima jornada",
    "Compra sugerida de carne",
    "Precio propuesto para el clásico",
    "Alertas del modelo",
    "Ventas de la jornada",
    "Stock",
    "Costo unitario",
    "Costo exacto",
    "Margen",
    "Precio de venta",
  ],
  en: [
    "Next-day classic silpancho forecast",
    "Suggested beef purchase",
    "Suggested classic silpancho price",
    "Model alerts",
    "Sales for this shift",
    "Stock",
    "Unit cost",
    "Exact recipe cost",
    "Margin",
    "Selling price",
  ],
};
export function factsFor(s: Snapshot, h: Headlines, lang: Language): Fact[] {
  const f: Fact[] = [],
    titles = factTitles[lang];
  const add = (
    key: string,
    label: string,
    value: number,
    unit: string,
    source: Fact["source"],
  ) => {
    if (!Number.isFinite(value)) throw Error("invalid_fact");
    f.push({ id: "H" + (f.length + 1), key, label, value, unit, source });
  };
  modules.forEach((m, i) =>
    add(
      m,
      titles[i],
      h[m],
      ["unid", "g", "Bs", lang === "es" ? "alertas" : "alerts"][i],
      m,
    ),
  );
  add("sales", titles[4], s.summary.sales, "Bs", "postgres");
  for (const i of [...s.ingredients].sort((a, b) => a.id.localeCompare(b.id))) {
    add(
      i.id + ".stock",
      titles[5] + " · " + i.name,
      i.stock,
      i.unit,
      "postgres",
    );
    add(
      i.id + ".cost",
      titles[6] + " · " + i.name,
      i.unitCost,
      "Bs/" + i.unit,
      "postgres",
    );
  }
  for (const p of [...s.products].sort((a, b) => a.id.localeCompare(b.id))) {
    add(
      p.id + ".cost",
      titles[7] + " · " + p.name,
      p.exactCost,
      "Bs",
      "postgres",
    );
    add(
      p.id + ".margin",
      titles[8] + " · " + p.name,
      p.margin,
      "%",
      "postgres",
    );
    add(p.id + ".price", titles[9] + " · " + p.name, p.price, "Bs", "postgres");
  }
  return f;
}
// El servidor reconstruye las etiquetas, unidades, origen y valores de Postgres.
export function verifyFacts(
  s: Snapshot,
  input: unknown,
  lang: Language,
): Fact[] | null {
  if (
    !Array.isArray(input) ||
    input.length !== 5 + 2 * s.ingredients.length + 3 * s.products.length
  )
    return null;
  const h = {} as Headlines;
  for (const [i, key] of modules.entries()) {
    const n = input[i]?.value;
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 1e10)
      return null;
    h[key] = n;
  }
  const expected = factsFor(s, h, lang);
  return expected.every(
    (f, i) =>
      input[i] && Object.entries(f).every(([k, v]) => input[i][k] === v),
  )
    ? expected
    : null;
}
export const planSchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "recommendations"],
  properties: {
    summary: { type: "string" },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "module",
          "action",
          "justification",
          "risks",
          "requiresApproval",
        ],
        properties: {
          module: { type: "string", enum: modules },
          action: { type: "string" },
          justification: { type: "string" },
          risks: { type: "string" },
          requiresApproval: { type: "boolean" },
        },
      },
    },
  },
};
const reference = /\[\[(H[1-9]\d*)\]\]/g;
function keys(obj: unknown, names: string[]): boolean {
  return (
    !!obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).sort().join("|") === names.slice().sort().join("|")
  );
}
export function validPlan(
  candidate: unknown,
  facts: Fact[],
): candidate is Plan {
  if (!keys(candidate, ["summary", "recommendations"])) return false;
  const p = candidate as Plan,
    known = new Set(facts.map((f) => f.id));
  function clean(value: unknown, cite = false) {
    if (typeof value !== "string" || !value.trim() || value.length > 1500)
      return false;
    let count = 0,
      valid = true;
    const rest = value.replace(reference, (_, id: string) => {
      valid = valid && known.has(id);
      count++;
      return " ";
    });
    return (
      valid &&
      (!cite || count > 0) &&
      !/[\p{N}\[\]<>]/u.test(rest) &&
      !/\b(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|cien|mil|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million)\b/i.test(
        rest,
      )
    );
  }
  return (
    clean(p.summary, true) &&
    Array.isArray(p.recommendations) &&
    p.recommendations.length >= 1 &&
    p.recommendations.length <= 4 &&
    new Set(p.recommendations.map((r) => r?.module)).size ===
      p.recommendations.length &&
    p.recommendations.every(
      (r) =>
        keys(r, [
          "module",
          "action",
          "justification",
          "risks",
          "requiresApproval",
        ]) &&
        modules.includes(r.module) &&
        r.requiresApproval === true &&
        clean(r.action) &&
        clean(r.justification, true) &&
        clean(r.risks),
    )
  );
}
export function renderFacts(
  text: string,
  facts: Fact[],
  lang: Language,
): string {
  const numbers = new Intl.NumberFormat(lang === "es" ? "es-BO" : "en-US", {
    maximumFractionDigits: 4,
    useGrouping: true,
  });
  return text.replace(reference, (_, id: string) => {
    const f = facts.find((x) => x.id === id);
    if (!f) throw Error("unknown_fact");
    return (
      numbers.format(f.value) +
      " " +
      (lang === "en" && f.unit === "unid" ? "units" : f.unit)
    );
  });
}
export function localPlan(lang: Language, question = ""): Plan {
  const es = lang === "es";
  const actions = es
    ? [
        "Planifica la preparación del clásico.",
        "Revisa la reposición de carne.",
        "Compara los precios antes de cambiar la carta.",
        "Contrasta el conteo con los movimientos.",
      ]
    : [
        "Plan classic silpancho preparation.",
        "Review the beef purchase.",
        "Compare scenarios before changing the menu.",
        "Check the count against stock movements.",
      ];
  const reasons = es
    ? [
        "La demanda estimada para la próxima jornada es [[H1]].",
        "El modelo sugiere [[H2]] de carne.",
        "El escenario propuesto para el clásico usa [[H3]].",
        "El análisis encuentra [[H4]].",
      ]
    : [
        "Next shift demand is estimated at [[H1]].",
        "The model suggests buying [[H2]] of beef.",
        "The suggested classic silpancho price is [[H3]].",
        "The model reports [[H4]].",
      ];
  const risks = es
    ? [
        "El historial es limitado.",
        "Revisa el plazo y la vida útil.",
        "La elasticidad es un supuesto.",
        "Una diferencia necesita un nuevo conteo.",
      ]
    : [
        "The sales history is limited.",
        "Check lead time and shelf life.",
        "Elasticity is an assumption.",
        "Verify a discrepancy by recounting.",
      ];
  const order = modules.map((m, i) => ({
    module: m,
    action: actions[i],
    justification: reasons[i],
    risks: risks[i],
    requiresApproval: true,
  }));
  const topic = [
    /demanda|forecast|demand|vend/,
    /compr|repon|beef|restock|purchas/,
    /precio|price|profit|margen/,
    /anomal|conteo|merma|count|waste/,
  ].findIndex((p) => p.test(question.toLowerCase()));
  if (topic >= 0) order.unshift(...order.splice(topic, 1));
  return {
    summary:
      topic >= 0
        ? order[0].justification
        : es
          ? "La jornada registra [[H5]]. La proyección del clásico es [[H1]]."
          : "Shift sales are [[H5]]. The classic silpancho forecast is [[H1]].",
    recommendations: order,
  };
}
