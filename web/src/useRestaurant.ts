import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DataError,
  cotizarPedido,
  isOfflineError,
  obtenerEstado,
  onlineWrites,
  type OrderInput,
  type OrderReceipt,
  type RestaurantActions,
} from "./data/api";
import { rememberedOwner, listenToAuth, signIn, signOut } from "./data/auth";
import { observeVersion } from "./data/realtime";
import {
  clearSnapshot,
  enqueue,
  readQueue,
  readSnapshot,
  removeQueued,
  saveQueued,
  writeSnapshot,
  type QueuedOrder,
  type Snapshot,
} from "./data/local";
import { flushQueue } from "./data/queue";
import { apiMessage } from "./errors";
import type { Role } from "./types";

function localized(error: unknown) {
  const lang = document.documentElement.lang === "en" ? "en" : "es";
  return new Error(
    apiMessage(error instanceof Error ? error.message : String(error), lang),
  );
}
export function useRestaurant() {
  const [owner, setOwner] = useState<string | null>(rememberedOwner);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [queue, setQueue] = useState<QueuedOrder[]>([]);
  const [boot, setBoot] = useState(true),
    [offline, setOffline] = useState(!navigator.onLine),
    [problem, setProblem] = useState("");
  const current = useRef(owner),
    sequence = useRef(0),
    applied = useRef<{ sequence: number; role: Role | false }>({
      sequence: 0,
      role: false,
    }),
    bus = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    return listenToAuth((next) => {
      if (current.current !== next) {
        if (current.current)
          sessionStorage.removeItem("valle-purchase-preview");
        applied.current = { sequence: 0, role: false };
        current.current = next;
        setOwner(next);
        setSnapshot(null);
        setQueue([]);
        setProblem("");
        setBoot(!!next);
      }
      if (!next) setBoot(false);
    });
  }, []);
  const sameSession = useCallback(
    () => !!owner && current.current === owner && rememberedOwner() === owner,
    [owner],
  );
  const readPending = useCallback(async () => {
    if (!owner) return;
    const rows = await readQueue(owner);
    if (sameSession()) setQueue(rows);
  }, [owner, sameSession]);
  const refresh = useCallback(async () => {
    if (!owner || !sameSession()) return false;
    if (!navigator.onLine) {
      setOffline(true);
      setBoot(false);
      return false;
    }
    const attempt = ++sequence.current;
    try {
      const state = await obtenerEstado();
      if (!sameSession()) return false;
      if (attempt < applied.current.sequence) return applied.current.role;
      if (!["admin", "caja", "cocina", "barra"].includes(state.role))
        throw new DataError("Inicia sesión para continuar.", 403);
      applied.current = { sequence: attempt, role: state.role };
      const record = { owner, state, savedAt: Date.now() };
      setSnapshot(record);
      setBoot(false);
      setOffline(false);
      setProblem("");
      await writeSnapshot(record);
      return state.role;
    } catch (err) {
      if (!sameSession()) return false;
      if (attempt < applied.current.sequence) return applied.current.role;
      setBoot(false);
      if (isOfflineError(err)) {
        setOffline(true);
        const cached = await readSnapshot(owner).catch(() => null);
        if (cached && sameSession() && attempt >= applied.current.sequence)
          setSnapshot(cached);
      } else {
        setProblem(err instanceof Error ? err.message : String(err));
        if (err instanceof DataError && [401, 403].includes(err.status)) {
          applied.current = { sequence: attempt, role: false };
          setSnapshot(null);
          setQueue([]);
          await clearSnapshot(owner);
        }
      }
      return false;
    }
  }, [owner, sameSession]);
  const synchronize = useCallback(async () => {
    if (!owner) return;
    const role = await refresh();
    if (!sameSession() || (role !== "caja" && role !== "admin")) return;
    try {
      const settled = await flushQueue(owner, sameSession);
      if (settled.size) {
        await refresh();
        bus.current?.postMessage("queue");
      }
    } catch (error) {
      if (sameSession()) {
        if (isOfflineError(error)) setOffline(true);
        else setProblem(String(error));
      }
    } finally {
      await readPending();
    }
  }, [owner, refresh, sameSession, readPending]);
  useEffect(() => {
    let realtime: (() => void) | undefined;
    const disconnected = () => {
      setOffline(true);
      realtime?.();
      realtime = undefined;
    };
    window.addEventListener("offline", disconnected);
    if (!owner) {
      const connected = () => setOffline(false);
      window.addEventListener("online", connected);
      return () => {
        window.removeEventListener("offline", disconnected);
        window.removeEventListener("online", connected);
      };
    }
    let live = true;
    async function initialize() {
      try {
        const cached = await readSnapshot(owner!);
        if (!live || !sameSession()) return;
        if (cached && !navigator.onLine) {
          setSnapshot((existing) =>
            existing?.owner === owner && existing.savedAt >= cached.savedAt
              ? existing
              : cached,
          );
          setBoot(false);
        }
        await readPending();
      } catch (error) {
        if (live) setProblem(String(error));
      }
      if (live) await synchronize();
    }
    void initialize();
    const subscribe = () => {
      if (navigator.onLine)
        realtime ??= observeVersion(owner, () => {
          if (live && navigator.onLine) void refresh();
        });
    };
    subscribe();
    const online = () => {
      if (live) {
        subscribe();
        void synchronize();
      }
    };
    window.addEventListener("online", online);
    const interval = window.setInterval(() => {
      if (navigator.onLine) online();
    }, 15000);
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("el-valle:queue:" + owner);
    bus.current = channel;
    if (channel)
      channel.onmessage = () => {
        if (live) void readPending();
      };
    return () => {
      live = false;
      realtime?.();
      clearInterval(interval);
      channel?.close();
      bus.current = null;
      window.removeEventListener("online", online);
      window.removeEventListener("offline", disconnected);
    };
  }, [owner, refresh, sameSession, synchronize, readPending]);
  const actions = useMemo<RestaurantActions>(() => {
    async function write<A extends unknown[], R>(
      fn: (...args: A) => Promise<R>,
      args: A,
    ) {
      if (!sameSession())
        throw localized(new Error("Inicia sesión para continuar."));
      if (offline || !navigator.onLine)
        throw localized(new Error("Esta acción requiere conexión."));
      let result: R;
      try {
        result = await fn(...args);
      } catch (error) {
        if (isOfflineError(error)) setOffline(true);
        throw localized(error);
      }
      await refresh();
      return result;
    }
    const bind =
      <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
      (...args: A) =>
        write(fn, args);
    return {
      avanzarComanda: bind(onlineWrites.avanzarComanda),
      cobrarPedido: bind(onlineWrites.cobrarPedido),
      entregarPedido: bind(onlineWrites.entregarPedido),
      cancelarPedido: bind(onlineWrites.cancelarPedido),
      cambiarPrecio: bind(onlineWrites.cambiarPrecio),
      registrarMerma: bind(onlineWrites.registrarMerma),
      crearCompra: bind(onlineWrites.crearCompra),
      recibirCompra: bind(onlineWrites.recibirCompra),
      guardarRecomendacion: bind(onlineWrites.guardarRecomendacion),
      guardarDecision: bind(onlineWrites.guardarDecision),
      editarSupuesto: bind(onlineWrites.editarSupuesto),
      registrarTiempoPedido: bind(onlineWrites.registrarTiempoPedido),
      registrarConteo: bind(onlineWrites.registrarConteo),
      cambiarPrecioVenta: bind(onlineWrites.cambiarPrecioVenta),
      revisarRecomendacion: bind(onlineWrites.revisarRecomendacion),
      cerrarJornada: bind(onlineWrites.cerrarJornada),
      aplicarAlzaDemo: bind(onlineWrites.aplicarAlzaDemo),
      cargarPedidosDemo: bind(onlineWrites.cargarPedidosDemo),
      restaurarEscenario: bind(onlineWrites.restaurarEscenario),
      cotizarPedido,
      async crearPedido(body: OrderInput): Promise<OrderReceipt> {
        if (!owner || !sameSession())
          throw localized(new Error("Inicia sesión para continuar."));
        let receipt: OrderReceipt = { kind: "queued" };
        if (offline || !navigator.onLine) await enqueue(owner, body);
        else {
          try {
            const settled = await flushQueue(owner, sameSession, body);
            receipt = settled.get(body.key) ?? receipt;
          } catch (error) {
            if (!isOfflineError(error)) throw localized(error);
            // La cola ya contiene la orden con su clave original, incluso si se perdió la respuesta del commit.
            setOffline(true);
          }
          if (receipt.kind === "confirmed") await refresh();
        }
        await readPending();
        bus.current?.postMessage("queue");
        return receipt;
      },
    };
  }, [owner, offline, refresh, sameSession, readPending]);
  async function decide(row: QueuedOrder, choice: "retry" | "discard") {
    if (row.owner !== owner || !sameSession() || !row.error || !row.sequence)
      return;
    if (choice === "discard") await removeQueued(row.sequence);
    else await saveQueued({ ...row, error: null });
    await readPending();
    bus.current?.postMessage("queue");
    await synchronize();
  }
  async function logout() {
    await signOut();
    if (owner) await clearSnapshot(owner);
    sessionStorage.removeItem("valle-draft");
    location.hash = "";
  }
  const state = snapshot?.owner === owner ? snapshot?.state : null;
  return {
    state,
    user: state ? { role: state.role } : null,
    owner,
    boot,
    offline,
    problem,
    queue,
    savedAt: snapshot?.savedAt,
    actions,
    login: signIn,
    logout,
    retry: synchronize,
    decide,
  };
}
