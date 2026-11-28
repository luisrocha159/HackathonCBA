import type { Database, Json } from "./database.types";
import { supabase } from "./client";
import type { PurchaseProposal, Role, State } from "../types";
export type StationState = State & { role: Role };
export type OrderLine = { productId: string; quantity: number };
export type OrderInput = {
  key: string;
  mode: "mesa" | "llevar";
  table: number | null;
  items: OrderLine[];
};
export type Quote = {
  total: number;
  quantity: number;
  lines: (OrderLine & { subtotal: number })[];
};
export type OrderReceipt =
  { kind: "confirmed"; id: number; shiftNumber?: number } | { kind: "queued" | "rejected" };
type AdminReceipt = { id?: number; [key: string]: unknown };
export class DataError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = "",
  ) {
    super(message);
  }
}
export function isOfflineError(error: unknown) {
  return (
    (error instanceof DataError &&
      (error.status === 0 ||
        (error.status >= 500 && !error.code.startsWith("P0")))) ||
    error instanceof TypeError ||
    (error instanceof DOMException && error.name === "TimeoutError")
  );
}
type RpcWithPayload = Exclude<
  keyof Database["public"]["Functions"],
  "obtener_estado"
>;
async function result<T>(
  call: PromiseLike<{
    data: Json | null;
    error: { message: string; code: string } | null;
    status: number;
  }>,
): Promise<T> {
  const { data, error, status } = await call;
  if (error) throw new DataError(error.message, status, error.code);
  // Las RPC públicas devuelven jsonb. El contrato del documento se comprueba contra SQL en test:db.
  return data as T;
}
function rpc<T>(name: RpcWithPayload, payload: object): Promise<T> {
  return result<T>(
    supabase
      .rpc(name, { payload: payload as Json })
      .abortSignal(AbortSignal.timeout(14000)),
  );
}
export const obtenerEstado = () =>
  result<StationState>(
    supabase.rpc("obtener_estado").abortSignal(AbortSignal.timeout(14000)),
  );
export const cotizarPedido = (payload: { items: OrderLine[] }) =>
  rpc<Quote>("cotizar_pedido", payload);
export const crearPedido = (payload: OrderInput) =>
  rpc<{ id: number; shiftNumber?: number }>("crear_pedido", payload);
export const avanzarComanda = (payload: { id: number; status: string }) =>
  rpc<AdminReceipt>("avanzar_comanda", payload);
export const cobrarPedido = (payload: { id: number; method: string }) =>
  rpc<AdminReceipt>("cobrar", payload);
export const entregarPedido = (payload: { id: number }) =>
  rpc<AdminReceipt>("entregar", payload);
export const cancelarPedido = (payload: { id: number; reason: string }) =>
  rpc<AdminReceipt>("cancelar", payload);
export const cambiarPrecio = (payload: {
  ingredientId: string;
  unitCost: number;
  supplierId: string;
}) => rpc<AdminReceipt>("cambiar_precio", payload);
export const registrarMerma = (payload: {
  ingredientId: string;
  quantity: number;
  reason: string;
}) => rpc<AdminReceipt>("registrar_merma", payload);
export const crearCompra = (payload: {
  items: { ingredientId: string; quantity: number }[];
  reason: string;
}) => rpc<AdminReceipt>("crear_compra", payload);
export const recibirCompra = (payload: { id: number }) =>
  rpc<AdminReceipt>("recibir_compra", payload);
export const guardarRecomendacion = ({
  proposal,
  version,
}: {
  horizon: number;
  proposal: PurchaseProposal;
  version: number;
}) => rpc<AdminReceipt>("guardar_recomendacion", { ...proposal, version });
export type PlanRecommendation = {
  version: number;
  type: "demanda" | "precios" | "anomalías";
  productId?: string;
  newPrice?: number;
  countId?: number;
  wasteId?: string;
  analysis: object;
};
export const guardarDecision = (payload: PlanRecommendation) =>
  rpc<{ id: number }>("guardar_recomendacion", payload);
export const editarSupuesto = (payload: {
  key: string;
  value: number;
  version: number;
}) => rpc<AdminReceipt>("editar_supuesto", payload);
export const registrarTiempoPedido = (payload: { seconds: number }) =>
  rpc<{ seconds: number; recordedAt: string }>("registrar_tiempo_pedido", payload);
export const registrarConteo = (payload: {
  ingredientId: string;
  physical: number;
  version: number;
}) => rpc<{ id: number }>("registrar_conteo", payload);
export const cambiarPrecioVenta = (payload: { id: number; reason: string }) =>
  rpc<AdminReceipt>("cambiar_precio_venta", payload);
export const revisarRecomendacion = (payload: {
  id: number;
  decision: string;
  reason: string;
}) => rpc<AdminReceipt>("revisar_recomendacion", payload);
export const cerrarJornada = () => rpc<AdminReceipt>("cerrar_jornada", {});
export const aplicarAlzaDemo = () => rpc<AdminReceipt>("aplicar_alza_demo", {});
export const cargarPedidosDemo = (
  payload: { referenceStates?: boolean; firstTwoOnly?: boolean } = {},
) => rpc<AdminReceipt>("cargar_pedidos_demo", payload);
export const restaurarEscenario = (payload: { confirm: string }) =>
  rpc<AdminReceipt>("restaurar_escenario", payload);
export const onlineWrites = {
  avanzarComanda,
  cobrarPedido,
  entregarPedido,
  cancelarPedido,
  cambiarPrecio,
  registrarMerma,
  crearCompra,
  recibirCompra,
  guardarRecomendacion,
  guardarDecision,
  editarSupuesto,
  registrarConteo,
  registrarTiempoPedido,
  cambiarPrecioVenta,
  revisarRecomendacion,
  cerrarJornada,
  aplicarAlzaDemo,
  cargarPedidosDemo,
  restaurarEscenario,
};
export type RestaurantActions = typeof onlineWrites & {
  crearPedido: (payload: OrderInput) => Promise<OrderReceipt>;
  cotizarPedido: typeof cotizarPedido;
};
