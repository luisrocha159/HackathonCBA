// Ridge: mínimos cuadrados regularizados, resueltos con eliminación de Gauss con pivote.
// Sin bibliotecas remotas; los coeficientes se aprenden, no se codifican como reglas.
export function fitRidge(xs: number[][], ys: number[], lambda = 0.5) {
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
export const predictRidge = (weights: number[], x: number[]) =>
  Math.max(
    0,
    weights.reduce((s, w, i) => s + w * x[i], 0),
  );
const features = (i: number) => [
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
