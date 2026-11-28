import { useCallback, useEffect, useRef, useState } from "react";
import { commitAndSync } from "./shared/operations";
import type { Role, State } from "./types";
import { apiMessage } from "./errors";

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
async function request<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(path, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    ...(body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  const value = await res.json();
  if (!res.ok)
    throw new ApiError(
      res.status,
      apiMessage(
        value.error,
        document.documentElement.lang === "en" ? "en" : "es",
      ),
    );
  return value;
}
interface User {
  role: Role;
  name: string;
}
export function useRestaurant() {
  const [user, setUser] = useState<User | null>(null),
    [state, setState] = useState<State | null>(null),
    [offline, setOffline] = useState(false),
    [boot, setBoot] = useState(true);
  const identity = useRef(0),
    seq = useRef(0),
    applied = useRef(0);
  const reset = useCallback((next: User | null) => {
    identity.current++;
    setState(null);
    setUser(next);
    setOffline(false);
  }, []);
  const check = useCallback(async () => {
    try {
      const session = await request<{ user: User | null }>("/api/session");
      reset(session.user);
    } catch {
      setOffline(true);
    } finally {
      setBoot(false);
    }
  }, [reset]);
  useEffect(() => {
    void check();
  }, [check]);
  const refresh = useCallback(async () => {
    const id = identity.current,
      n = ++seq.current;
    try {
      const next = await request<State>("/api/state");
      if (id === identity.current && n >= applied.current) {
        applied.current = n;
        setState(next);
        setOffline(false);
      }
    } catch (e) {
      if (id === identity.current && n >= applied.current) {
        if (e instanceof ApiError && e.status === 401) reset(null);
        else setOffline(true);
      }
      throw e;
    }
  }, [reset]);
  useEffect(() => {
    if (!user) return;
    const update = () => {
      void refresh().catch(() => {});
    };
    update();
    const stream = new EventSource("/api/events");
    stream.addEventListener("change", update);
    stream.onerror = update;
    const timer = window.setInterval(() => {
      if (stream.readyState !== EventSource.OPEN) update();
    }, 3000);
    window.addEventListener("online", update);
    const disconnected = () => setOffline(true);
    window.addEventListener("offline", disconnected);
    return () => {
      stream.close();
      clearInterval(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", disconnected);
    };
  }, [user, refresh]);
  async function login(role: Role, pin: string) {
    const session = await request<{ user: User }>("/api/login", { role, pin });
    reset(session.user);
  }
  async function logout() {
    await request("/api/logout", {});
    reset(null);
    location.hash = "";
  }
  async function mutate(path: string, body: object = {}) {
    const url = path.startsWith("/api/") ? path : "/api" + path;
    const { result } = await commitAndSync(() => request(url, body), refresh);
    return result;
  }
  return {
    user,
    state,
    boot,
    offline,
    login,
    logout,
    mutate,
    retry: user ? refresh : check,
  };
}
