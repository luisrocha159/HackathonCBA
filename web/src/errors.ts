import { messages } from "./messages";
import type { Lang } from "./types";
const english: Record<string, string> = {
  "Cantidad inválida: ingresa un entero positivo.":
    "Enter a positive whole quantity.",
  "Indica un motivo de 3 a 500 caracteres.":
    "Enter a reason between 3 and 500 characters.",
  "Indica una mesa entre 1 y 50.": "Choose a table between 1 and 50.",
  "Añade al menos un producto.": "Add at least one product.",
  "Clave de operación reutilizada con otro pedido.":
    "This order was already confirmed with different items. Check active orders before retrying.",
  "El proveedor no suministra este insumo.":
    "The supplier does not provide this ingredient.",
  "Precio inválido. Debe ser positivo con hasta 4 decimales.":
    "Enter a positive price with up to four decimal places.",
  "El escenario ya fue ejecutado o existen pedidos nuevos. Restaura la demo antes de repetir.":
    "Orders already exist. Restore the scenario before running it again.",
  "Transición de estado no permitida.":
    "The ticket cannot move to this status.",
  "El pedido ya fue cobrado.": "Payment has already been recorded.",
  "Pedido cancelado.": "This order was cancelled.",
  "Pedido ya cancelado.": "This order was already cancelled.",
  "Todas las áreas deben estar listas.": "Wait for all stations to finish.",
  "Cobra el pedido antes de entregarlo.": "Collect payment before delivery.",
  "No se puede cancelar un pedido cobrado o en preparación.":
    "Only unpaid orders awaiting preparation can be cancelled.",
  "Compra ya recibida.": "This purchase has already been received.",
  "Recomendación ya revisada.": "This proposal has already been reviewed.",
  "Propuesta desactualizada: cambiaron existencias, precios, jornada o compras pendientes. Genera una nueva propuesta.":
    "Stock, prices, the workday or incoming purchases changed. Generate a fresh proposal.",
  "No hay cantidades pendientes de compra.":
    "There are no outstanding quantities to purchase.",
  "Existen pedidos activos. Cobra y entrega o cancela antes de cerrar la jornada.":
    "Deliver and collect payment for active orders, or cancel them, before closing the shift.",
  "Inicia sesión para continuar.": "Sign in to continue.",
  "Confirmación requerida: RESTAURAR.": "Type RESTAURAR to confirm.",
  "Demasiados intentos. Vuelve a intentar en 15 minutos.":
    "Too many attempts. Try again in 15 minutes.",
  "Perfil o PIN incorrectos.": "Incorrect station or PIN.",
};
export function apiMessage(text: string, lang: Lang) {
  if (lang === "es") return text;
  if (text.startsWith("Stock insuficiente de "))
    return text
      .replace("Stock insuficiente de ", "Insufficient stock: ")
      .replace("disponible", "available")
      .replace("requerido", "required");
  return english[text] ?? messages.en.failed;
}
