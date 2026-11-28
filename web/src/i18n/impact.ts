import type { Lang } from "../types";
const words = {
  details: ["Ver cómo se estima el impacto", "See how impact is estimated"],
  overview: ["Impacto mensual proyectado", "Projected monthly impact"],
  scope: [
    "Margen recuperado al cambiar precios + menor caducidad simulada. El margen de ventas por faltantes se informa por separado porque depende de esas mismas ventas. El valor detectado en conteos y el tiempo quedan fuera del total.",
    "Margin recovered by changing prices + simulated spoilage savings. The margin on stockout sales is reported separately because it depends on those same sales. Count discrepancies and time are excluded from the total.",
  ],
  data: ["Dato", "Data"],
  synthetic: ["Simulación sintética", "Synthetic simulation"],
  assumption: ["Supuesto", "Assumption"],
  scenario: ["Proyección con supuestos", "Projection with assumptions"],
  margin: ["Margen protegido", "Protected margin"],
  shifts: ["jornadas/mes", "shifts/month"],
  basis: [
    "Costo de receta vigente menos costo base, ambos exactos del registro. Las unidades provienen del pronóstico de la próxima jornada al precio vigente.",
    "Current exact recipe cost minus its exact base cost, both from the register. Units come from the next-shift forecast at the current price.",
  ],
  erosionFormula: [
    "Margen en riesgo = alza de costo por plato × unidades previstas × jornadas/mes.",
    "Margin at risk = cost increase per dish × forecast units × shifts/month.",
  ],
  recoveryFormula: [
    "Margen recuperado = [(precio sugerido − costo vigente) × unidades al precio sugerido − (precio vigente − costo vigente) × unidades al precio vigente] × jornadas/mes.",
    "Recovered margin = [(suggested price − current cost) × units at suggested price − (current price − current cost) × units at current price] × shifts/month.",
  ],
  item: ["Plato", "Dish"],
  rise: ["Alza/plato · dato", "Rise/dish · data"],
  units: [
    "Unidades previstas · vigente → sugerido",
    "Forecast units · current → suggested",
  ],
  erosion: ["En riesgo/mes", "At risk/month"],
  recovered: ["Recuperado/mes", "Recovered/month"],
  total: ["Total", "Total"],
  noRise: [
    "Los costos actuales coinciden con el caso base o son menores. El plan de precios aún no identifica un alza.",
    "Current costs match or fall below the base case. The pricing plan has no cost increase to address.",
  ],
  purchasing: ["Faltantes y caducidad", "Stockouts and spoilage"],
  policies: [
    "Ambas políticas atienden la misma secuencia de pedidos sintéticos. Diferencia mensual = (tradicional − IA) × jornadas/mes ÷ jornadas simuladas.",
    "Both policies face identical synthetic orders. Monthly difference = (traditional − AI) × shifts/month ÷ simulated shifts.",
  ],
  metric: ["Medida", "Measure"],
  traditional: ["Tradicional", "Traditional"],
  model: ["IA", "AI"],
  monthly: ["Diferencia/mes", "Difference/month"],
  missed: ["Platos sin servir", "Unserved dishes"],
  shortage: [
    "Margen perdido por faltantes (platos y bebidas)",
    "Margin lost to stockouts (food and drinks)",
  ],
  expiry: ["Pérdida por caducidad", "Spoilage loss"],
  sample: ["Jornadas simuladas", "Simulated shifts"],
  count: ["Diferencias de inventario", "Inventory discrepancies"],
  latest: ["Último conteo de la jornada", "Latest shift count"],
  case: [
    "Caso de evaluación con el costo histórico del insumo",
    "Evaluation case at the ingredient’s historical cost",
  ],
  countFormula: [
    "Diferencia absoluta entre conteo físico y teórico × costo unitario registrado.",
    "Absolute difference between physical and book counts × recorded unit cost.",
  ],
  frequency: ["casos similares/mes", "similar cases/month"],
  detected: ["Valor mensual investigable", "Monthly value to investigate"],
  normal: [
    "Dentro de la tolerancia del detector. La proyección de diferencias alertadas es cero.",
    "Within the detector’s tolerance. Projected flagged discrepancies are zero.",
  ],
  investigate: [
    "El conteo identifica una diferencia para investigar. La recuperación monetaria requiere comprobar la causa y la corrección.",
    "The count identifies a discrepancy to investigate. Monetary recovery requires verification of the cause and corrective action.",
  ],
  time: ["Tiempo de registro de pedido", "Order entry time"],
  clock: [
    "Cronometrar con una persona desde el inicio del registro en caja hasta que se confirma el pedido.",
    "Time a person at the till from the start of entry until order confirmation.",
  ],
  target: ["Hipótesis del piloto", "Pilot hypothesis"],
  result: ["Medición real del piloto", "Actual pilot measurement"],
  pending: [
    "Pendiente de medición con una persona",
    "Awaiting a timed observation with a person",
  ],
  diff: ["Medición menos hipótesis", "Measurement minus hypothesis"],
  record: ["Registrar medición", "Record measurement"],
  seconds: ["Segundos observados por pedido", "Observed seconds per order"],
  save: ["Guardar medición", "Save measurement"],
  sensitivity: ["Sensibilidad del total", "Sensitivity of the total"],
  vary: [
    "Cada fila varía un solo supuesto en la misma hora de corte. Se respetan sus límites y los saltos de Bs 1. Las cifras se redondean al mostrarlas. El total se calcula con los valores originales.",
    "Each row varies one assumption at the same cutoff. Its limits and whole-Bs price steps still apply. Figures are rounded for display. The total uses the original values.",
  ],
  additional: ["Explorar otro supuesto", "Explore another assumption"],
  adjust: ["Editar supuestos", "Edit assumptions"],
  trial: ["Valor", "Value"],
  exposure: ["Conteos/mes", "Count value/month"],
  interval: ["s/pedido", "s/order"],
} satisfies Record<string, [string, string]>;
export const impactText = (lang: Lang) => (key: keyof typeof words) =>
  words[key][lang === "es" ? 0 : 1];
