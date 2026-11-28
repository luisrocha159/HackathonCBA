// Modelos locales, reproducibles y sin llamadas a APIs.
// La actualización Bayesiana aprende parámetros; recetas y stock siguen reglas exactas.
export function forecast(state) {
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

export function recommend(state, horizon = 1) {
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 7)
    throw new Error("Horizonte inválido: de 1 a 7 jornadas.");
  const prediction = forecast(state),
    demand = {};
  for (const p of state.products) {
    const f = prediction.products.find((x) => x.id === p.id);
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
          s + prediction.products.find((x) => x.id === p.id).mean * horizon,
        0,
      ) * share,
  );
  const incoming = {};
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
    snapshot: state.ingredients.map((i) => [i.id, i.stock, i.unitCost]),
    purchaseSnapshot: state.purchases
      .filter((p) => p.status === "Pendiente")
      .map((p) => p.id),
  };
}

// Ridge: mínimos cuadrados regularizados, resueltos con eliminación de Gauss con pivote.
// Sin bibliotecas remotas; los coeficientes se aprenden, no se codifican como reglas.
export function fitRidge(xs, ys, lambda = 0.5) {
  if (!xs.length || xs.length !== ys.length)
    throw new Error("Muestras de entrenamiento inválidas.");
  const n = xs[0].length;
  const a = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) =>
      j === n
        ? xs.reduce((s, x, k) => s + x[i] * ys[k], 0)
        : xs.reduce((s, x) => s + x[i] * x[j], 0) +
          (i === j && i !== 0 ? lambda : 0),
    ),
  );
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let j = i + 1; j < n; j++)
      if (Math.abs(a[j][i]) > Math.abs(a[pivot][i])) pivot = j;
    [a[i], a[pivot]] = [a[pivot], a[i]];
    if (Math.abs(a[i][i]) < 1e-10)
      throw new Error("Datos insuficientes para ajustar el modelo.");
    const scale = a[i][i];
    for (let j = i; j <= n; j++) a[i][j] /= scale;
    for (let k = 0; k < n; k++)
      if (k !== i) {
        const f = a[k][i];
        for (let j = i; j <= n; j++) a[k][j] -= f * a[i][j];
      }
  }
  return a.map((row) => row[n]);
}
export const predictRidge = (weights, x) =>
  Math.max(
    0,
    weights.reduce((s, w, i) => s + w * x[i], 0),
  );
const features = (i) => [
  1,
  i / 84,
  i % 7 === 5 || i % 7 === 6 ? 1 : 0,
  Math.sin((i * 2 * Math.PI) / 7),
  Math.cos((i * 2 * Math.PI) / 7),
];

export function evaluateLab() {
  let seed = 20261128;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const names = [
    "Silpancho Clásico",
    "Silpancho Especial",
    "Trancapecho",
    "Jugo de Naranja",
    "Soda Personal",
  ];
  const series = names.map((name, p) =>
    Array.from({ length: 84 }, (_, day) => {
      const x = features(day),
        base = [18, 7, 12, 15, 10][p];
      return Math.max(
        0,
        Math.round(
          base +
            day * 0.12 +
            (x[2] ? base * 0.6 : 0) +
            2 * x[3] +
            (random() - 0.5) * 5,
        ),
      );
    }),
  );
  const points = [],
    coefficients = [];
  for (let p = 0; p < 5; p++) {
    for (let day = 56; day < 84; day++) {
      const xs = Array.from({ length: day }, (_, i) => features(i)),
        ys = series[p].slice(0, day);
      const weights = fitRidge(xs, ys, 0.15);
      const predicted = predictRidge(weights, features(day));
      const baseline = ys.slice(-7).reduce((s, v) => s + v, 0) / 7;
      points.push({
        product: names[p],
        dayIndex: day,
        actual: series[p][day],
        predicted,
        baseline,
      });
      if (day === 83) coefficients.push({ product: names[p], weights });
    }
  }
  const modelMae =
    points.reduce((s, p) => s + Math.abs(p.actual - p.predicted), 0) /
    points.length;
  const baselineMae =
    points.reduce((s, p) => s + Math.abs(p.actual - p.baseline), 0) /
    points.length;
  return {
    source: "sintético",
    seed: 20261128,
    trainDays: 56,
    testDays: 28,
    products: 5,
    points,
    coefficients,
    modelMae,
    baselineMae,
    improvement: 100 * (1 - modelMae / baselineMae),
    model: "Regresión ridge local",
    baseline: "Promedio móvil de 7 jornadas",
    features: [
      "Intercepto",
      "Tendencia",
      "Fin de semana",
      "Seno semanal",
      "Coseno semanal",
    ],
    protocol:
      "Origen móvil: para cada día se entrena exclusivamente con días anteriores. 56 días iniciales y 28 días de evaluación por producto.",
    warning:
      "Datos generados artificialmente para verificar la técnica. Estas métricas no demuestran una mejora en ventas reales ni validan el pronóstico oficial.",
  };
}
