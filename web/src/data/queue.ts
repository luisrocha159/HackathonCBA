import {
  crearPedido,
  isOfflineError,
  type OrderInput,
  type OrderReceipt,
} from "./api";
import { enqueue, readQueue, removeQueued, saveQueued } from "./local";
import { projectHost } from "./client";

// El número de secuencia de IndexedDB fija el orden incluso entre pestañas.
// La clave única en Postgres protege también contra un cierre tras el COMMIT.
export async function flushQueue(
  owner: string,
  stillCurrent: () => boolean,
  newOrder?: OrderInput,
): Promise<Map<string, OrderReceipt>> {
  async function drain() {
    if (!stillCurrent()) throw new Error("Inicia sesión para continuar.");
    if (newOrder) await enqueue(owner, newOrder);
    const receipts = new Map<string, OrderReceipt>();
    for (const row of await readQueue(owner)) {
      if (!stillCurrent() || row.error || !navigator.onLine) break;
      let result;
      try {
        result = await crearPedido(row.body);
      } catch (error) {
        if (isOfflineError(error)) throw error;
        if (!stillCurrent()) break;
        await saveQueued({
          ...row,
          error: error instanceof Error ? error.message : String(error),
        });
        receipts.set(row.key, { kind: "rejected" });
        break;
      }
      await removeQueued(row.sequence!);
      receipts.set(row.key, { kind: "confirmed", id: result.id, shiftNumber: result.shiftNumber });
    }
    return receipts;
  }
  return navigator.locks
    ? navigator.locks.request(
        "el-valle:queue:" + projectHost + ":" + owner,
        drain,
      )
    : drain();
}
