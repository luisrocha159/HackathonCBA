import type {
  Ingredient,
  Order,
  Product,
  RecipeLine,
  Item,
  PurchaseLine,
} from "../types.ts";

/** Only the data the local model reads, shared by the live state and the official replay. */
export interface ModelState {
  businessDay: string;
  orders: (Pick<Order, "businessDay" | "status" | "mode"> & {
    items: Pick<Item, "productId" | "quantity" | "area">[];
  })[];
  products: (Pick<Product, "id" | "name" | "area"> & {
    recipe: Pick<RecipeLine, "ingredientId" | "quantity">[];
  })[];
  ingredients: Pick<
    Ingredient,
    "id" | "name" | "unit" | "stock" | "minStock" | "unitCost" | "baseUnitCost"
  >[];
  purchases: {
    id: number;
    status: string;
    items: Pick<PurchaseLine, "ingredientId" | "quantity">[];
  }[];
}
// Modelos locales, reproducibles y sin llamadas a APIs.
// La actualización Bayesiana aprende parámetros; recetas y stock siguen reglas exactas.
export function forecast(state: ModelState) {
  const usable = state.orders.filter(
    (o) => o.businessDay < state.businessDay && o.status === "Entregado",
  );
  const dates = [...new Set(usable.map((o) => o.businessDay))].sort();
  const days = dates.length;
  return {
    model: "Gamma-Poisson local",
    days,
    dates,
    confidence: days < 14 ? "Baja" : days < 30 ? "Media" : "Moderada",
    prior: { alpha: 1, beta: 1 },
    sampleNote:
      "Sólo se observan jornadas con ventas registradas; días sin registros no se suponen días de demanda cero.",
    products: state.products.map((p) => {
      const observed = usable.reduce(
        (s, o) =>
          s +
          o.items
            .filter((i) => i.productId === p.id)
            .reduce((n, i) => n + i.quantity, 0),
        0,
      );
      const alpha = 1 + observed,
        beta = 1 + days,
        mean = alpha / beta;
      const variance = mean + alpha / (beta * beta);
      return {
        id: p.id,
        name: p.name,
        observed,
        alpha,
        beta,
        mean,
        variance,
        upper: Math.ceil(mean + 1.645 * Math.sqrt(variance)),
        baseline: days ? observed / days : 0,
      };
    }),
  };
}

export function recommend(state: ModelState, horizon = 1) {
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 7)
    throw new Error("Horizonte inválido: de 1 a 7 jornadas.");
  const prediction = forecast(state),
    demand: Record<string, number> = {};
  for (const p of state.products) {
    const f = prediction.products.find((x) => x.id === p.id)!;
    // Cantidad conservadora de unidades, sumando incertidumbre predictiva entre jornadas.
    const units = Math.ceil(
      f.mean * horizon +
        1.645 *
          Math.sqrt(
            horizon * f.mean +
              (horizon * horizon * f.alpha) / (f.beta * f.beta),
          ),
    );
    for (const r of p.recipe)
      demand[r.ingredientId] =
        (demand[r.ingredientId] || 0) + r.quantity * units;
  }
  const history = state.orders.filter(
    (o) => o.businessDay < state.businessDay && o.status === "Entregado",
  );
  const plateCount = history
    .flatMap((o) => o.items)
    .filter((i) => i.area === "Cocina")
    .reduce((n, i) => n + i.quantity, 0);
  const takeaway = history
    .filter((o) => o.mode === "llevar")
    .flatMap((o) => o.items)
    .filter((i) => i.area === "Cocina")
    .reduce((n, i) => n + i.quantity, 0);
  const share = plateCount ? takeaway / plateCount : 0.3;
  demand["INS-13"] = Math.ceil(
    state.products
      .filter((p) => p.area === "Cocina")
      .reduce(
        (s, p) =>
          s + prediction.products.find((x) => x.id === p.id)!.mean * horizon,
        0,
      ) * share,
  );
  const incoming: Record<string, number> = {};
  for (const p of state.purchases.filter((p) => p.status === "Pendiente"))
    for (const i of p.items)
      incoming[i.ingredientId] = (incoming[i.ingredientId] || 0) + i.quantity;
  const items = state.ingredients.map((i) => {
    const traditional = Math.max(
      0,
      i.minStock - i.stock - (incoming[i.id] || 0),
    );
    const required = demand[i.id] || 0,
      recommended = Math.max(
        0,
        Math.ceil(required + i.minStock - i.stock - (incoming[i.id] || 0)),
      );
    const change = (i.unitCost / i.baseUnitCost - 1) * 100;
    return {
      id: i.id,
      name: i.name,
      unit: i.unit,
      stock: i.stock,
      minStock: i.minStock,
      unitCost: i.unitCost,
      incoming: incoming[i.id] || 0,
      demand: required,
      traditional,
      recommended,
      estimatedCost: Math.round(recommended * i.unitCost * 100) / 100,
      priceChange: change,
      urgency: i.stock < i.minStock ? "Hoy" : "Próxima jornada",
      explanation: `Demanda estimada ${required} ${i.unit} + reserva ${i.minStock} − existencia ${i.stock} − en camino ${incoming[i.id] || 0}.${change > 0.01 ? ` Precio +${change.toFixed(1)}% frente a la base; revisar proveedor.` : ""}`,
    };
  });
  return {
    model: prediction.model,
    horizon,
    businessDay: state.businessDay,
    forecast: prediction,
    items,
    total:
      Math.round(items.reduce((s, i) => s + i.estimatedCost, 0) * 100) / 100,
    warning:
      prediction.days < 14
        ? "Historial insuficiente: propuesta exploratoria de baja confianza. No es una predicción validada para el negocio."
        : "Revisa capacidad, vida útil y plazo del proveedor antes de comprar.",
    method:
      "Posterior Gamma(1 + unidades observadas, 1 + jornadas observadas). Reserva predictiva aproximada unilateral con z=1.645; no es un intervalo exacto con muestras pequeñas.",
    traditionalMethod:
      "Reponer únicamente hasta stock mínimo, descontando compras pendientes.",
    takeawayShare: share,
    snapshot: state.ingredients.map((i): [string, number, number] => [
      i.id,
      i.stock,
      i.unitCost,
    ]),
    purchaseSnapshot: state.purchases
      .filter((p) => p.status === "Pendiente")
      .map((p) => p.id),
  };
}
