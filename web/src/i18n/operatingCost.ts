import type { Lang } from "../types";

const copy = {
  title: ["Costo de operar", "Operating cost"],
  monthly: [
    "Presupuesto mensual en USD para un restaurante en operación.",
    "Monthly budget in USD for a restaurant in service.",
  ],
  measured: ["Costo medio por consulta a GLM", "Mean cost per GLM query"],
  sample: [
    "consultas con costo declarado en la prueba de GLM",
    "queries with reported cost in the GLM benchmark",
  ],
  samplePrior: [
    "Medición anterior al ensayo de diez preguntas.",
    "Measurement predates the ten-question benchmark.",
  ],
  daily: ["Consultas por día y local", "Daily queries per location"],
  assumption: ["Supuesto editable en Supuestos", "Editable in Assumptions"],
  formula: [
    "USD por consulta × consultas por día y local × 30 días × locales",
    "USD per query × daily queries per location × 30 days × locations",
  ],
  locations: ["Locales", "Locations"],
  volume: ["Consultas/mes", "Queries/month"],
  monthlyTotal: ["Total/mes", "Monthly total"],
  basis: [
    "La media incluye reintentos y respuestas rechazadas con costo declarado. Se calcula con GLM como único modelo. En servicio, un intento adicional con DeepSeek también puede generar un cargo.",
    "The mean includes retries and rejected responses with reported costs. The benchmark uses GLM alone. In service, an additional DeepSeek attempt can also incur a charge.",
  ],
  shared: [
    "Ambos escenarios comparten un proyecto Supabase Micro y un despliegue Vercel con un asiento. Cinco locales requieren aislamiento por sucursal y una prueba de capacidad. Los totales excluyen excedentes, impuestos, equipos y soporte humano.",
    "Both scenarios share one Supabase Micro project and one Vercel deployment with one deployer seat. Five locations require branch isolation and capacity testing. Totals exclude overages, taxes, hardware and staff support.",
  ],
  plans: ["Planes y límites · 28/11/2026", "Plans and limits · Nov 28, 2026"],
  supabase: [
    "Free cuesta USD 0 e incluye 500 MB de base de datos. Puede pausarse tras una semana de inactividad. Pro parte de USD 25/mes, cubre una instancia Micro e incluye 8 GB de disco por proyecto y 250 GB de egreso.",
    "Free costs USD 0 and includes a 500 MB database. It can pause after a week of inactivity. Pro starts at USD 25/month, covers one Micro instance and includes 8 GB of disk per project and 250 GB of egress.",
  ],
  vercel: [
    "Hobby cuesta USD 0 para uso personal o no comercial. El escenario comercial usa Pro desde USD 20/mes con un asiento de despliegue y 1 TB de transferencia CDN mensual.",
    "Hobby costs USD 0 for personal or non-commercial use. The commercial scenario uses Pro from USD 20/month with one deployer seat and 1 TB of monthly CDN transfer.",
  ],
  terms: ["Condiciones de Hobby", "Hobby terms"],
  audit: ["Ver intentos", "View attempts"],
  unknown: [
    "Un guion indica que el proveedor no informó el valor. El costo de la consulta incluye sus intentos facturados. El detalle está disponible para las consultas registradas desde la fase 4.",
    "A dash means the provider did not report a value. Query costs include billed attempts. Attempt details are available for queries logged since phase 4.",
  ],
  finish: ["Fin de generación", "Finish reason"],
  attempts: ["Intentos", "Attempts"],
  requested: ["Modelo solicitado", "Requested model"],
  reported: ["Modelo informado", "Reported model"],
} satisfies Record<string, readonly [string, string]>;

export function operatingText(lang: Lang) {
  return (key: keyof typeof copy) => copy[key][lang === "es" ? 0 : 1];
}
