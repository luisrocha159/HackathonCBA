import type { OrderInput, StationState } from "./api";
import { projectHost } from "./client";

export type Snapshot = { owner: string; savedAt: number; state: StationState };
export type QueuedOrder = {
  sequence?: number;
  owner: string;
  key: string;
  body: OrderInput;
  createdAt: number;
  error: string | null;
};
let connection: Promise<IDBDatabase> | undefined;
function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("el-valle:" + projectHost, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("snapshots", { keyPath: "owner" });
      const queue = db.createObjectStore("queue", {
        keyPath: "sequence",
        autoIncrement: true,
      });
      queue.createIndex("owner", "owner");
      queue.createIndex("operation", ["owner", "key"], { unique: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      connection = undefined;
      reject(request.error);
    };
  });
  return connection;
}
async function transact<T>(
  name: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, mode),
      result = run(tx.objectStore(name));
    tx.oncomplete = () => resolve(result.result);
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB"));
    tx.onerror = () => reject(tx.error);
  });
}
export const readSnapshot = (owner: string): Promise<Snapshot | undefined> =>
  transact("snapshots", "readonly", (s) => s.get(owner));
export const writeSnapshot = (record: Snapshot) =>
  transact("snapshots", "readwrite", (s) => s.put(record));
export const clearSnapshot = (owner: string) =>
  transact("snapshots", "readwrite", (s) => s.delete(owner));
export const readQueue = (owner: string): Promise<QueuedOrder[]> =>
  transact("queue", "readonly", (s) => s.index("owner").getAll(owner));
export const removeQueued = (sequence: number) =>
  transact("queue", "readwrite", (s) => s.delete(sequence));
export const saveQueued = (row: QueuedOrder) =>
  transact("queue", "readwrite", (s) => s.put(row));
export async function enqueue(owner: string, body: OrderInput) {
  const record: QueuedOrder = {
    owner,
    key: body.key,
    body,
    createdAt: Date.now(),
    error: null,
  };
  try {
    await transact("queue", "readwrite", (s) => s.add(record));
  } catch (error) {
    // Un doble toque o una respuesta perdida pueden reabrir la misma operación.
    const prior: QueuedOrder | undefined = await transact(
      "queue",
      "readonly",
      (s) => s.index("operation").get([owner, body.key]),
    );
    if (!prior) throw error;
    if (JSON.stringify(prior.body) !== JSON.stringify(body))
      throw new Error("Clave de operación reutilizada con otro pedido.");
  }
}
