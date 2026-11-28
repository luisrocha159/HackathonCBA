import type { Lang } from "../types";

const copy = {
  title: ["Costo de operar", "Operating cost"],
  oneLocation: [
    "Presupuesto mensual para un local",
    "Monthly budget for one location",
  ],
  budgetDetails: [
    "Ver desglose y escenarios por local",
    "See cost breakdown and location scenarios",
  ],
  monthly: [
    "Presupuesto mensual en USD para un restaurante en operación.",
    "Monthly budget in USD for a restaurant in service.",
  ],
  measured: [
    "Costo medio por consulta a DeepSeek",
    "Mean cost per DeepSeek query",
  ],
  sample: [
    "consultas con costo declarado en el ensayo de DeepSeek de fase 4",
    "queries with reported cost in the phase 4 DeepSeek benchmark",
  ],
  daily: ["Consultas por día y local", "Daily queries per location"],
  assumption: [
    "Supuesto editable en Ajustes del negocio",
    "Editable in Business settings",
  ],
  formula: [
    "USD por consulta × consultas por día y local × 30 días × locales",
    "USD per query × daily queries per location × 30 days × locations",
  ],
  locations: ["Locales", "Locations"],
  volume: ["Consultas/mes", "Queries/month"],
  monthlyTotal: ["Total/mes", "Monthly total"],
  basis: [
    "La media incluye reintentos y respuestas rechazadas con costo declarado en el ensayo individual de DeepSeek. En servicio, si DeepSeek falla, el intento con GLM puede sumar otro cargo. El presupuesto usa la media original antes de redondear.",
    "The mean includes retries and rejected responses with reported costs in the DeepSeek-only benchmark. In service, if DeepSeek fails, the GLM fallback can add a charge. The budget uses the mean before rounding.",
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
  normalized: ["Normalización", "Normalization"],
  requested: ["Modelo solicitado", "Requested model"],
  reported: ["Modelo informado", "Reported model"],
} satisfies Record<string, readonly [string, string]>;

export function operatingText(lang: Lang) {
  return (key: keyof typeof copy) => copy[key][lang === "es" ? 0 : 1];
}

const validationTranslations: Record<string, [string, string]> = {
  verified: ["Verificado", "Verified"],
  ok: ["Verificado", "Verified"],
  pendiente: ["Pendiente", "Pending"],
  invalid_output: ["Respuesta rechazada", "Response rejected"],
  invalid_json: ["JSON inválido", "Invalid JSON"],
  truncated: ["Respuesta truncada", "Truncated response"],
  inverted_interval: ["Intervalo invertido", "Reversed interval"],
  unknown_reference: ["Referencia inexistente", "Unknown reference"],
  missing_reference: ["Falta una referencia", "Missing reference"],
  disallowed_number: ["Cifra no permitida", "Disallowed number"],
  missing_relevant_reference: [
    "Falta un hecho relacionado con la pregunta",
    "Missing a fact relevant to the question",
  ],
  schema_sin_recomendaciones: [
    "Falta una recomendación",
    "Missing recommendation",
  ],
  schema_modulo_repetido: ["Módulo repetido", "Duplicate module"],
  schema_aprobacion_incorrecta: [
    "Aprobación incorrecta para el módulo",
    "Incorrect approval for module",
  ],
  schema_texto_vacio: ["Texto vacío", "Empty text"],
  schema_texto_largo: ["Texto demasiado largo", "Text too long"],
  schema_marcado: ["Marcado no permitido", "Disallowed markup"],
  schema_campos_plan: ["Campos de plan incorrectos", "Invalid plan fields"],
  schema_campos_recomendacion: [
    "Campos de recomendación incorrectos",
    "Invalid recommendation fields",
  ],
  schema_tipo_recomendaciones: [
    "La lista de recomendaciones tiene un formato inválido",
    "Invalid recommendation list format",
  ],
  schema_demasiadas_recomendaciones: [
    "Demasiadas recomendaciones",
    "Too many recommendations",
  ],
  schema_modulo_desconocido: ["Módulo desconocido", "Unknown module"],
  schema_tipo_texto: ["El campo requiere texto", "Text field required"],
  context_limit: ["Límite de contexto", "Context limit"],
  schema: ["Esquema inválido", "Invalid schema"],
  no_key: ["Sin clave", "Missing key"],
  credits: ["Sin créditos", "Insufficient credit"],
  provider_error: ["Error del proveedor", "Provider error"],
  rate_limit: ["Límite de consultas", "Rate limit"],
  timeout: ["Tiempo agotado", "Timeout"],
  unavailable: ["Proveedor no disponible", "Provider unavailable"],
};
export const validationLabel = (lang: Lang, code: string) =>
  validationTranslations[code]?.[lang === "es" ? 0 : 1] ?? code;
const normalizations = {
  schema_aprobacion_incorrecta: [
    "Aprobación ajustada a la regla del módulo",
    "Approval aligned with module policy",
  ],
  schema_modulo_repetido: [
    "Se conservó la primera recomendación del módulo",
    "First recommendation for this module retained",
  ],
} as const;
export const normalizationLabel = (
  lang: Lang,
  code: keyof typeof normalizations,
) => normalizations[code][lang === "es" ? 0 : 1];
