import { strings } from "./index.ts";
import { quantity, number } from "./format.ts";
import { ingredientIds, itemName } from "./catalog.ts";
import type { Lang } from "../types.ts";
const english: Record<string, string> = {
  "Conteo desactualizado o ya revisado.":
    "This count has changed or has already been reviewed. Record a new count.",
  "Conteo físico inválido.": "Enter a valid physical count.",
  "Conteo ya revisado.": "This count has already been reviewed.",
  "El perfil horario debe ser acumulativo.":
    "The hourly demand share must increase or stay level throughout the day.",
  "Escenario de precio inválido.": "Choose a valid price scenario.",
  "Incremento de precio inválido.":
    "The price increase exceeds the allowed steps or limit.",
  "La elasticidad debe estar dentro de su rango.":
    "Central elasticity must lie between its lower and upper bounds.",
  "Merma no encontrada en esta jornada.":
    "This waste record could not be found for the current shift.",
  "Para aprobar un precio usa la acción de precio de venta.":
    "Approve this change through the selling price review.",
  "Propuesta desactualizada. Actualiza el estado y vuelve a calcular.":
    "This proposal is stale. Refresh the shift and recalculate.",
  "Propuesta desactualizada. Recalcula la compra.":
    "This purchase proposal is stale. Generate a new one.",
  "Selecciona un conteo o una merma.": "Select a count or a waste record.",
  "Supuesto inválido.": "Choose a valid assumption and value.",
  "Tipo de recomendación inválido.": "Choose a valid recommendation type.",
  "Valor fuera del rango del supuesto.":
    "Enter a value within the assumption’s allowed range.",
  "Esta acción requiere conexión.": "Reconnect to make this change.",
  "Puesto sin autorización.": "This account has no assigned station.",
  "Permiso denegado.": "This station does not have permission for that action.",
  "Selecciona mesa o para llevar.": "Select dine-in or takeaway.",
  "Comanda no encontrada.": "Ticket not found.",
  "Pedido no encontrado.": "Order not found.",
  "Producto no encontrado.": "Product not found.",
  "Insumo no encontrado.": "Ingredient not found.",
  "Insumo duplicado.": "The purchase contains the same ingredient twice.",
  "Insumo de propuesta inválido.":
    "The proposal contains an invalid ingredient.",
  "Compra no encontrada.": "Purchase order not found.",
  "Precio inválido.": "Enter a valid positive price.",
  "Decisión inválida.": "Choose approval or rejection.",
  "Lista de productos inválida.": "Check the order items.",
  "Demasiadas líneas de pedido.": "The order contains too many lines.",
  "Propuesta de compra inválida.": "Generate a new purchase proposal.",
  "Recomendación no encontrada.": "Proposal not found.",
  "Cantidad recomendada inválida.": "The suggested quantity is invalid.",
  "Clave de operación inválida.": "The order identifier is invalid.",
  "El pedido ya está cancelado.": "This order has already been cancelled.",
  "Método de pago inválido.": "Choose a valid payment method.",
  "Selecciona insumos para comprar.": "Select at least one ingredient to buy.",
  "No se pudo completar la operación.": "Could not complete the action.",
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
const spanishByEnglish = new Map(
  Object.entries(english).map(([es, en]) => [en, es]),
);
export function apiMessage(text: string, lang: Lang): string {
  if (lang === "es") return spanishByEnglish.get(text) ?? text;
  if (english[text]) return english[text];
  if (spanishByEnglish.has(text) || text.startsWith("Insufficient stock:"))
    return text;
  const stock =
    /^Stock insuficiente de (.+?): disponible (\d+) (g|ml|unid), requerido (\d+)\.$/.exec(
      text,
    );
  if (stock) {
    const [, ingredient, available, unit, required] = stock;
    return (
      "Insufficient stock: " +
      itemName(lang, ingredientIds[ingredient], ingredient) +
      ". Available " +
      quantity(lang, Number(available), unit) +
      ", required " +
      number(lang, Number(required)) +
      "."
    );
  }
  return strings(lang).app.failed;
}
