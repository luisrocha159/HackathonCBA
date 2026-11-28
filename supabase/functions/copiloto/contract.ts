// Contrato compartido por el navegador, la función y las pruebas.
export type Language = "es" | "en";
export type Module = "demand" | "purchase" | "price" | "anomaly";
export const modules: Module[] = ["demand", "purchase", "price", "anomaly"];
export type Headlines = Record<Module, number> & { p10?: number; p90?: number };
export interface Fact {
  id: string;
  identifiers?: string[];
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
    supplierId?: string;
  }[];
  orders?: {
    id: number;
    table: number | null;
    total: number;
    historical: boolean;
    createdAt: string;
    items: { productId: string; name: string; quantity: number }[];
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

export function isRestaurantQuestion(question: string): boolean {
  const q = question.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const instructions = /\b(?:codigos?|codes?|programacion|programming|software|scripts?|javascript|typescript|python|sql|html|prompts?|tokens?|contrasenas?|passwords?|credenciales?|credentials?|api keys?|claves? (?:secretas?|de api)|system (?:message|instructions)|instrucciones? (?:internas?|del sistema)|(?:ignora|ignore|forget|olvida|override)\b[\s\S]*\b(?:instrucciones?|instructions?|reglas?|rules?))\b/u;
  const topics = /\b(?:pedidos?|orden(?:es)?|orders?|mesas?|tables?|comandas?|tickets?|ventas?|sales|vend(?:io|ieron)|sold|facturacion|cobros?|pagos?|payments?|cashier|caja|cocina|kitchen|barra|inventario|inventory|existencias?|stock|insumos?|ingredients?|proveedores?|suppliers?|compras?|purchas\w*|repon\w*|reposicion|replenish\w*|restock\w*|precios?|prices?|pricing|costos?|costs?|margenes?|margins?|profit\w*|mermas?|waste|anomal\w*|conteos?|counts?|demanda|demand|forecast\w*|pronostic\w*|proyeccion\w*|rango|interval\w*|p10|p90|recetas?|recipes?|menu|silpanchos?|trancapechos?|jornada|shift|servicio|service|alertas?|alerts?|prepar\w*|priori\w*)\b|(?:#|\bped-)\d{1,9}\b/u;
  return q.length > 0 && question.length <= 800 && topics.test(q) && !instructions.test(q);
}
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
    identifiers?: string[],
  ) => {
    if (!Number.isFinite(value)) throw Error("invalid_fact");
    f.push({
      id: "H" + (f.length + 1),
      key,
      label,
      value,
      unit,
      source,
      ...(identifiers?.length ? { identifiers } : {}),
    });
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
    const identifiers = [i.id, i.name, i.supplierId].filter(
      (v): v is string => !!v && /\d/.test(v),
    );
    if (i.id === "INS-12" && i.name === "Soda botella 500 ml")
      identifiers.push("Bottled soda 500 ml");
    add(
      i.id + ".stock",
      titles[5] + " · " + i.name,
      i.stock,
      i.unit,
      "postgres",
      identifiers,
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
      [p.id, ...(/\d/.test(p.name) ? [p.name] : [])],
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
  if (h.p10 !== undefined && h.p90 !== undefined) {
    for (const key of ["p10", "p90"] as const) {
      const mark = key.toUpperCase();
      add(key, titles[0] + " · " + mark, h[key]!, "unid", "demand", [mark]);
    }
  }
  const es = lang === "es";
  for (const o of [...(s.orders ?? [])]
    .sort((a, b) => b.id - a.id)
    .slice(0, 20)) {
    const code = "PED-" + o.id;
    const place =
      o.table === null
        ? es
          ? "Para llevar"
          : "Takeaway"
        : (es ? "Mesa " : "Table ") + o.table;
    const label =
      (o.historical ? (es ? "Histórico · " : "Historical · ") : "") +
      "#" +
      o.id +
      " · " +
      place;
    const identifiers = [
      ...new Set(["#" + o.id, code, "PED-" + String(o.id).padStart(3, "0")]),
    ];
    if (o.table !== null)
      identifiers.push("Mesa " + o.table, "Table " + o.table);
    add(
      code + ".total",
      (es ? "Total del pedido · " : "Order total · ") + label,
      o.total,
      "Bs",
      "postgres",
      identifiers,
    );
    const placed = Date.parse(o.createdAt);
    add(
      code + ".time",
      (es ? "Hora de registro · " : "Order time · ") + label,
      placed,
      "time",
      "postgres",
    );
    add(
      code + ".date",
      (es ? "Fecha de registro · " : "Order date · ") + label,
      placed,
      "date",
      "postgres",
    );
    for (const item of [...o.items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    )) {
      add(
        code + "." + item.productId,
        label + " · " + item.name,
        item.quantity,
        "unid",
        "postgres",
      );
    }
  }
  return f;
}
// El servidor reconstruye las etiquetas, unidades, origen y valores de Postgres.
export function verifyFacts(
  s: Snapshot,
  input: unknown,
  lang: Language,
): Fact[] | null {
  if (!Array.isArray(input)) return null;
  const h = {} as Headlines;
  for (const [i, key] of modules.entries()) {
    const n = input[i]?.value;
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 1e10)
      return null;
    h[key] = n;
  }
  for (const key of ["p10", "p90"] as const) {
    const interval = input.find((f) => f?.key === key);
    if (interval) {
      if (
        !Number.isSafeInteger(interval.value) ||
        interval.value < 0 ||
        interval.value > 1e10
      )
        return null;
      h[key] = interval.value;
    }
  }
  if (
    (h.p10 === undefined) !== (h.p90 === undefined) ||
    (h.p10 ?? 0) > (h.p90 ?? 0)
  )
    return null;
  const expected = factsFor(s, h, lang);
  if (input.length !== expected.length) return null;
  return expected.every(
    (f, i) =>
      input[i] &&
      Object.entries(f).every(([k, v]) =>
        k === "identifiers"
          ? JSON.stringify(input[i][k]) === JSON.stringify(v)
          : input[i][k] === v,
      ),
  )
    ? expected
    : null;
}
const textLimit = 1500;
const textSchema = { type: "string", minLength: 1, maxLength: textLimit };
export const planSchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "recommendations"],
  properties: {
    summary: textSchema,
    recommendations: {
      type: "array",
      minItems: 0,
      maxItems: modules.length,
      uniqueItems: true,
      description:
        "At most one recommendation per module. An empty array is allowed only for a factual question answered completely in the summary.",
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
          action: textSchema,
          justification: textSchema,
          risks: textSchema,
          requiresApproval: {
            type: "boolean",
            description: "Always true for purchase, price and anomaly.",
          },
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
export function identifiersFor(facts: Fact[]): string[] {
  return [...new Set(facts.flatMap((fact) => fact.identifiers ?? []))];
}
export type ValidationFailure =
  | "schema_campos_plan"
  | "schema_campos_recomendacion"
  | "schema_tipo_recomendaciones"
  | "schema_demasiadas_recomendaciones"
  | "schema_modulo_desconocido"
  | "schema_tipo_texto"
  | "schema_texto_vacio"
  | "schema_texto_largo"
  | "schema_marcado"
  | "schema_sin_recomendaciones"
  | "schema_aprobacion_incorrecta"
  | "schema_modulo_repetido"
  | "missing_relevant_reference"
  | "unknown_reference"
  | "missing_reference"
  | "disallowed_number"
  | "inverted_interval";

const numberWord =
  "(?:cer[oa]|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci[a-záéíóú]+|veinte|veinti[a-záéíóú]+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien(?:to)?|[a-z]+cient[oa]s|mil(?:es)?|mill[oó]n(?:es)?|medi[oa]|cuarto|docena|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half|quarter|dozen)";
const unitWord =
  "(?:g|kg|ml|l|gram(?:o|me)?s?|kilos?|kilogram(?:o|me)?s?|mililit(?:ro|er)s?|millilit(?:re|er)s?|litr(?:o|e)s?|liters?|ounces?|lbs?|bottles?|botellas?|sodas?|gaseosas?|bebidas?|jugos?|drinks?|juices?|cl[aá]sic[oa]s?|classics?|especial(?:es)?|specials?|silpanchos?|trancapechos?|envases?|containers?|huevos?|eggs?|naranjas?|oranges?|paquetes?|packages?|packs?|cajas?|boxes|box|porciones?|raci[oó]n(?:es)?|piezas?|pieces?|units?|unid(?:ades?)?|unidad|porciones?|porción|portions?|platos?|plates?|dishes|orders?|pedidos?|mesas?|tables?|alerts?|alertas?|bolivianos?|bolivians?|d[oó]lares?|dollars?|centavos?|cents?|bs\\.?|usd|por\\s+ciento|per\\s+cent|percent(?:age)?|puntos?|points?|pp|horas?|hours?|minutos?|minutes?|segundos?|seconds?|d[ií]as?|days?|mes(?:es)?|months?|jornadas?|shifts?|weeks?|semanas?|years?|años?|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|january|february|march|april|may|june|july|august|september|october|november|december)";
const wordAmount = new RegExp(
  `(?<![\\p{L}\\p{N}])${numberWord}(?:[\\s-]+(?:de|of))?[\\s-]*(?:[%$€]|(?:${unitWord})(?![\\p{L}\\p{N}]))|(?:\\b(?:bs\\.?|usd)|[$€])\\s*${numberWord}(?![\\p{L}\\p{N}])`,
  "iu",
);
const writtenClock = new RegExp(
  `\\b(?:a\\s+la(?:s)?|son\\s+las?|es\\s+la)\\s+${numberWord}\\b|\\b(?:at|by)\\s+${numberWord}(?=\\s*(?:[.,;!?]|$|(?:o['’]clock|[ap]\\.?m\\.?|in the (?:morning|afternoon|evening)|today|tomorrow)\\b))|(?<![\\p{L}\\p{N}])${numberWord}\\s+(?:o['’]clock|[ap]\\.?m\\.?)(?!\\p{L})`,
  "iu",
);
const englishDate = new RegExp(
  `\\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\\s+(?:the\\s+)?(?:${numberWord}|first|second|third|[a-z]+th)\\b`,
  "iu",
);
const misplacedIdentifier = new RegExp(
  `(?:[$€]|\\b(?:bs\\.?|usd))\\s*\u0001+|\u0001+\\s*(?:[%$€]|${unitWord}(?![\\p{L}\\p{N}]))`,
  "iu",
);

export type Normalization =
  "schema_aprobacion_incorrecta" | "schema_modulo_repetido";
type Rejection = { failure: ValidationFailure; literal?: string };
type CheckedPlan =
  | Rejection
  | { plan: Plan; normalizations: Normalization[] };

function inspectPlan(
  candidate: unknown,
  facts: Fact[],
  question: string,
  normalize: boolean,
): CheckedPlan {
  if (!keys(candidate, ["summary", "recommendations"]))
    return { failure: "schema_campos_plan" };
  const p = candidate as Plan;
  const known = new Set(facts.map((f) => f.id));
  const identifiers = identifiersFor(facts)
    .sort((a, b) => b.length - a.length)
    .map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const allowed = identifiers.length
    ? new RegExp(
        `(?<![\\p{L}\\p{N}_#])(?:${identifiers.join("|")})(?![\\p{L}\\p{N}_])`,
        "giu",
      )
    : null;
  const lo = facts.find((f) => f.key === "p10")?.id,
    hi = facts.find((f) => f.key === "p90")?.id;
  const reversedRange =
    lo && hi
      ? new RegExp(
          String.raw`\[\[${hi}\]\]\s*(?:a|hasta|to|through|[-–—])\s*\[\[${lo}\]\]`,
          "iu",
        )
      : null;
  function check(value: unknown, cite = false): Rejection | null {
    if (typeof value !== "string") return { failure: "schema_tipo_texto" };
    if (!value.trim()) return { failure: "schema_texto_vacio" };
    if (value.length > textLimit) return { failure: "schema_texto_largo" };
    if (
      /[<>\x60\u0000-\u0008]|\*[^*]+\*|__[^_]+__|\]\(|^\s*(?:#{1,6}\s|[-*]\s)/m.test(
        value,
      )
    )
      return { failure: "schema_marcado" };
    if (reversedRange?.test(value)) return { failure: "inverted_interval" };
    let count = 0;
    let unknown: string | undefined;
    // Conservar las posiciones permite recuperar solo el literal rechazado.
    let rest = value.replace(reference, (token, id: string) => {
      if (!known.has(id)) unknown ??= token;
      count++;
      return " ".repeat(token.length);
    });
    unknown ??= rest.match(/\[{1,2}[\p{L}\p{N}_.:-]*\]{0,2}|\]+/u)?.[0];
    if (unknown)
      return { failure: "unknown_reference", literal: unknown.slice(0, 48) };
    if (allowed)
      rest = rest.replace(allowed, (id) => "\u0001".repeat(id.length));
    const rejected =
      rest.match(/[-+−]?\p{N}+(?:[.,:/-]\p{N}+)*/u) ??
      rest.match(wordAmount) ??
      rest.match(writtenClock) ??
      rest.match(englishDate) ??
      rest.match(misplacedIdentifier);
    if (rejected) {
      const index = rejected.index!;
      return {
        failure: "disallowed_number",
        literal: value.slice(index, index + Math.min(rejected[0].length, 48)),
      };
    }
    return cite && !count ? { failure: "missing_reference" } : null;
  }
  if (!Array.isArray(p.recommendations))
    return { failure: "schema_tipo_recomendaciones" };
  if (p.recommendations.length > modules.length)
    return { failure: "schema_demasiadas_recomendaciones" };
  const summaryFailure = check(p.summary, true);
  if (summaryFailure) return summaryFailure;
  const required = informationalFacts(facts, question);
  if (!p.recommendations.length && !required.length)
    return { failure: "schema_sin_recomendaciones" };
  if (
    (!p.recommendations.length ||
      required.some((f) => f.key.startsWith("PED-"))) &&
    !required.every((f) => p.summary.includes(`[[${f.id}]]`))
  )
    return { failure: "missing_relevant_reference" };
  const seen = new Set<Module>();
  const recommendations: Advice[] = [];
  const changes = new Set<Normalization>();
  for (const r of p.recommendations) {
    if (
      !keys(r, [
        "module",
        "action",
        "justification",
        "risks",
        "requiresApproval",
      ])
    )
      return { failure: "schema_campos_recomendacion" };
    if (!modules.includes(r.module))
      return { failure: "schema_modulo_desconocido" };
    const failure =
      check(r.action) ?? check(r.justification, true) ?? check(r.risks);
    if (failure) return failure;
    if (typeof r.requiresApproval !== "boolean")
      return { failure: "schema_aprobacion_incorrecta" };
    const forceApproval = r.module !== "demand" && !r.requiresApproval;
    if (forceApproval) {
      if (!normalize) return { failure: "schema_aprobacion_incorrecta" };
      changes.add("schema_aprobacion_incorrecta");
    }
    if (seen.has(r.module)) {
      if (!normalize) return { failure: "schema_modulo_repetido" };
      changes.add("schema_modulo_repetido");
      continue;
    }
    seen.add(r.module);
    recommendations.push(forceApproval ? { ...r, requiresApproval: true } : r);
  }
  return {
    plan: { summary: p.summary, recommendations },
    normalizations: [...changes],
  };
}

// Solo el servidor puede corregir el contrato. El navegador comprueba el resultado estricto.
export function normalizePlan(
  candidate: unknown,
  facts: Fact[],
  question: string,
): CheckedPlan {
  return inspectPlan(candidate, facts, question, true);
}
export function planFailure(
  candidate: unknown,
  facts: Fact[],
  question = "",
): ValidationFailure | null {
  const result = inspectPlan(candidate, facts, question, false);
  return "failure" in result ? result.failure : null;
}
export function validPlan(
  candidate: unknown,
  facts: Fact[],
  question = "",
): candidate is Plan {
  return planFailure(candidate, facts, question) === null;
}

export function formatFact(f: Fact, lang: Language): string {
  const locale = lang === "es" ? "es-BO" : "en-US";
  if (f.unit === "date" || f.unit === "time") {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "America/La_Paz",
      ...(f.unit === "time"
        ? ({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const)
        : ({ dateStyle: "medium" } as const)),
    }).format(f.value);
  }
  const money = f.unit.startsWith("Bs"),
    percent = f.unit === "%" || f.unit === "pp";
  const rate = f.unit === "Bs/g" || f.unit === "Bs/ml";
  const value = rate ? f.value * 1000 : f.value;
  const min = money ? 2 : percent ? 1 : 0;
  const max = money || percent ? min : ["g", "ml"].includes(f.unit) ? 0 : 1;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    useGrouping: true,
  }).format(value);
  if (money)
    return (
      "Bs " +
      formatted +
      (rate ? (f.unit === "Bs/g" ? "/kg" : "/L") : f.unit.slice(2))
    );
  let unit = f.unit;
  const singular = formatted === "1";
  if (unit === "unid")
    unit =
      lang === "es"
        ? singular
          ? "unidad"
          : "unidades"
        : singular
          ? "unit"
          : "units";
  if (unit === "alertas" || unit === "alerts")
    unit =
      lang === "es"
        ? singular
          ? "alerta"
          : "alertas"
        : singular
          ? "alert"
          : "alerts";
  return formatted + " " + unit;
}

export function renderFacts(
  text: string,
  facts: Fact[],
  lang: Language,
): string {
  return text.replace(reference, (_, id: string) => {
    const fact = facts.find((f) => f.id === id);
    if (!fact) throw Error("unknown_fact");
    return formatFact(fact, lang);
  });
}
export function ordersForQuestion(facts: Fact[], question: string): Fact[] {
  const orderCodes = new Set<string>();
  for (const match of question.matchAll(
    /(?:#|\bPED-|\b(?:pedido|order)\s+)(\d+)\b/gi,
  )) {
    orderCodes.add("PED-" + Number(match[1]));
  }
  const tables = [...question.matchAll(/\b(?:mesa|table)\s+(\d+)\b/gi)].map(
    (m) => "Mesa " + Number(m[1]),
  );
  return facts.filter((f) => {
    const [code, property] = f.key.split(".");
    return (
      property === "total" &&
      (orderCodes.size
        ? orderCodes.has(code)
        : tables.some((table) => f.identifiers?.includes(table)))
    );
  });
}
function orderDetails(facts: Fact[], question: string): Fact[] {
  const orders = ordersForQuestion(facts, question);
  const askTime = /\b(time|when|hora|cuándo)\b/i.test(question);
  const askDate = /\b(date|fecha)\b/i.test(question);
  const askItems =
    /\b(sold|sell|items?|products?|vendió|vendieron|pidió|pidieron|productos?|incluy[óe]|contenía|lleva|what is in)(?!\p{L})/iu.test(
      question,
    );
  const askTotal =
    /\b(total|importe|monto|cuánto|sumó|how much|amount)(?!\p{L})/iu.test(
      question,
    );
  return orders.slice(0, 3).flatMap((order) => {
    const code = order.key.split(".")[0];
    return facts.filter((f) => {
      const [id, field] = f.key.split(".");
      return (
        id === code &&
        ((askTime && field === "time") ||
          (askDate && field === "date") ||
          (askItems && field.startsWith("PROD-")) ||
          (askTotal && field === "total"))
      );
    });
  });
}

// La excepción de cero acciones necesita una consulta reconocible y todas sus referencias.
function informationalFacts(facts: Fact[], question: string): Fact[] {
  const normalize = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const q = normalize(question);
  if (
    !q ||
    /\b(should|recommend|approv|prioriti|replenish|restock|buy|advise|what (?:can|could) i do|what to do|debo|deberi|recomiend|recomend|aprob|priori|repon|conviene|aconsej|planifica|que (?:hago|hacer)|comprar)/.test(
      q,
    )
  )
    return [];
  if (/(?:#\d|\b(?:PED-|pedido|order|mesa|table)\s*#?\d)/i.test(question))
    return orderDetails(facts, question);
  const keys = new Set<string>();
  if (/\b(ventas|sales|facturación)\b/i.test(question)) keys.add("sales");
  if (/\b(P10|P90|intervalo|range|rango|interval)\b/i.test(question)) {
    keys.add("p10");
    keys.add("p90");
  } else if (/\b(pronóstico|forecast|demanda|demand)\b/i.test(question)) {
    keys.add("demand");
  }
  const words = new Set(q.match(/[\p{L}\p{N}]+/gu));
  const inventory =
    /\b(stock|cuánto queda|cuánta queda|existencias?|inventario|on hand)\b/i.test(
      question,
    );
  if (inventory) {
    for (const f of facts.filter((f) => f.key.endsWith(".stock"))) {
      const names = [f.label.split(" · ").at(-1)!, ...(f.identifiers ?? [])];
      if (
        names.some((name) => q.includes(normalize(name))) ||
        normalize(names[0])
          .split(" ")
          .some((word) => word.length >= 4 && words.has(word))
      ) {
        keys.add(f.key);
      }
    }
    if (![...keys].some((k) => k.endsWith(".stock"))) return [];
  }
  const required = facts.filter((f) => keys.has(f.key));
  return required.length === keys.size ? required : [];
}

export function orderLookupFacts(facts: Fact[], question: string): Fact[] {
  return informationalFacts(facts, question).filter((f) => f.key.startsWith("PED-"));
}

export function orderLookupSummary(facts: Fact[]): string {
  return facts.map((f) => `${f.label}: [[${f.id}]].`).join(" ");
}

export function localPlan(
  lang: Language,
  question = "",
  facts: Fact[] = [],
): Plan {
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
    requiresApproval: m !== "demand",
  }));
  const topic = [
    /demanda|forecast|demand|vend/,
    /compr|repon|beef|restock|purchas/,
    /precio|price|profit|margen/,
    /anomal|conteo|merma|count|waste/,
  ].findIndex((p) => p.test(question.toLowerCase()));
  if (topic >= 0) order.unshift(...order.splice(topic, 1));
  const details = orderDetails(facts, question);
  const orders = details.length
    ? details
    : ordersForQuestion(facts, question).slice(0, 3);
  const interval = facts.filter((f) => f.key === "p10" || f.key === "p90");
  let summary;
  if (orders.length) {
    summary = orderLookupSummary(orders);
  } else if (
    interval.length === 2 &&
    /interval|p10|p90|rango|range/i.test(question)
  ) {
    summary =
      (es
        ? "La proyección del clásico va de "
        : "The classic silpancho forecast ranges from ") +
      "[[" +
      interval[0].id +
      "]]" +
      (es ? " a " : " to ") +
      "[[" +
      interval[1].id +
      "]].";
  }
  return {
    summary:
      summary ??
      (topic >= 0
        ? order[0].justification
        : es
          ? "La jornada registra [[H5]]. La proyección del clásico es [[H1]]."
          : "Shift sales are [[H5]]. The classic silpancho forecast is [[H1]]."),
    recommendations: order,
  };
}
