import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { forecast, recommend, evaluateLab } from "./intelligence.js";
import { tables } from "./reference.js";

const publicRoot = path.resolve(
  fileURLToPath(new URL("../public/", import.meta.url)),
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};
const roleNames = {
  admin: "Administrador",
  caja: "Mesero / Caja",
  cocina: "Cocina",
  barra: "Barra",
};
function projectOrder(order, role) {
  if (role === "admin") return order;
  const { cost, consumption, ...rest } = order;
  const area = role === "cocina" ? "Cocina" : role === "barra" ? "Barra" : null;
  return {
    ...rest,
    items: order.items
      .filter((i) => !area || i.area === area)
      .map(({ cost, costUnits, ...item }) => item),
  };
}
function redact(state, role) {
  if (role === "admin") return state;
  const area = role === "cocina" ? "Cocina" : role === "barra" ? "Barra" : null;
  const tickets = area
    ? state.tickets.filter((t) => t.area === area)
    : state.tickets;
  const orderIds = new Set(tickets.map((t) => t.orderId));
  const orders = state.orders
    .filter((o) => !area || orderIds.has(o.id))
    .map((o) => projectOrder(o, role));
  return {
    ...state,
    products: state.products.map(
      ({ id, name, description, area, price, art }) => ({
        id,
        name,
        description,
        area,
        price,
        art,
      }),
    ),
    orders,
    tickets: tickets.map((t) => ({
      ...t,
      items: t.items.map(({ cost, costUnits, ...i }) => i),
    })),
    ingredients: [],
    suppliers: [],
    alerts: [],
    prices: [],
    wastes: [],
    movements: [],
    purchases: [],
    recommendations: [],
    audit: [],
    summary: {
      sales: role === "caja" ? state.summary.sales : 0,
      collected: role === "caja" ? state.summary.collected : 0,
      active: orders.filter(
        (o) => !["Entregado", "Cancelado"].includes(o.status),
      ).length,
    },
  };
}

export function createApp({ store, pins = {} }) {
  const sessions = new Map(),
    attempts = new Map();
  const credentials = Object.fromEntries(
    Object.entries({
      admin: process.env.ADMIN_PIN || "1234",
      caja: process.env.CAJA_PIN || "1111",
      cocina: process.env.COCINA_PIN || "2222",
      barra: process.env.BARRA_PIN || "3333",
      ...pins,
    }).map(([role, pin]) => {
      const salt = randomBytes(16);
      return [role, { salt, hash: scryptSync(pin, salt, 32) }];
    }),
  );
  const send = (res, status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  const session = (req) => {
    const token = (req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("valle_session="))
      ?.slice(14);
    const s = token && sessions.get(token);
    if (s && s.expires > Date.now()) return { ...s, token };
    if (token) sessions.delete(token);
    return null;
  };
  return http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    try {
      const url = new URL(req.url, "http://" + req.headers.host),
        pathname = url.pathname;
      if (pathname === "/api/health")
        return send(res, 200, {
          ok: true,
          storage: "SQLite",
          version: "1.0.0",
        });
      if (pathname.startsWith("/api/")) {
        const mutation = !["GET", "HEAD"].includes(req.method);
        if (mutation) {
          if (req.headers.origin && req.headers.origin !== url.origin)
            return send(res, 403, { error: "Origen no permitido." });
          if (req.headers["sec-fetch-site"] === "cross-site")
            return send(res, 403, { error: "Origen no permitido." });
          if (!req.headers["content-type"]?.startsWith("application/json"))
            return send(res, 415, { error: "Se requiere JSON." });
        }
        let body = {};
        if (mutation) {
          let size = 0,
            chunks = [];
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 65536)
              return send(res, 413, { error: "Solicitud demasiado grande." });
            chunks.push(chunk);
          }
          try {
            body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
          } catch {
            return send(res, 400, { error: "JSON inválido." });
          }
          if (!body || typeof body !== "object" || Array.isArray(body))
            return send(res, 400, { error: "Solicitud inválida." });
        }
        if (pathname === "/api/login" && req.method === "POST") {
          const ip = req.socket.remoteAddress,
            old = attempts.get(ip),
            entry =
              old && old.until > Date.now()
                ? old
                : { count: 0, until: Date.now() + 15 * 60 * 1000 };
          if (entry.count >= 12)
            return send(res, 429, {
              error: "Demasiados intentos. Vuelve a intentar en 15 minutos.",
            });
          const cred =
            typeof body.role === "string" &&
            Object.hasOwn(credentials, body.role)
              ? credentials[body.role]
              : null;
          if (
            typeof body.pin !== "string" ||
            body.pin.length > 100 ||
            !cred ||
            !timingSafeEqual(scryptSync(body.pin, cred.salt, 32), cred.hash)
          ) {
            entry.count++;
            attempts.set(ip, entry);
            return send(res, 401, { error: "Perfil o PIN incorrectos." });
          }
          attempts.delete(ip);
          // Cada ingreso crea una sesión independiente por navegador.
          for (const [key, s] of sessions)
            if (s.expires < Date.now()) sessions.delete(key);
          if (sessions.size > 1000)
            return send(res, 503, { error: "Límite de sesiones alcanzado." });
          const token = randomBytes(32).toString("hex"),
            user = { role: body.role, name: roleNames[body.role] };
          sessions.set(token, {
            user,
            expires: Date.now() + 8 * 60 * 60 * 1000,
          });
          res.setHeader(
            "Set-Cookie",
            `valle_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`,
          );
          return send(res, 200, { user });
        }
        const s = session(req);
        if (pathname === "/api/session" && req.method === "GET")
          return send(res, 200, { user: s?.user || null });
        if (!s)
          return send(res, 401, { error: "Inicia sesión para continuar." });
        const role = s.user.role,
          admin = role === "admin",
          cash = admin || role === "caja";
        const deny = () =>
          send(res, 403, {
            error: "Tu perfil no tiene permiso para esta acción.",
          });
        if (pathname === "/api/logout" && req.method === "POST") {
          sessions.delete(s.token);
          res.setHeader(
            "Set-Cookie",
            "valle_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
          );
          return send(res, 200, { ok: true });
        }
        if (pathname === "/api/state" && req.method === "GET")
          return send(res, 200, redact(store.state(), role));
        if (pathname === "/api/reference" && req.method === "GET")
          return admin ? send(res, 200, tables) : deny();
        if (pathname === "/api/forecast" && req.method === "GET")
          return admin ? send(res, 200, forecast(store.state())) : deny();
        if (pathname === "/api/lab" && req.method === "GET")
          return admin ? send(res, 200, evaluateLab()) : deny();
        if (pathname === "/api/export" && req.method === "GET") {
          if (!admin) return deny();
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="el-valle-respaldo.json"',
          );
          return send(res, 200, {
            exportedAt: new Date().toISOString(),
            version: 1,
            ...store.state(),
          });
        }
        if (pathname === "/api/orders" && req.method === "POST") {
          if (!cash) return deny();
          return send(
            res,
            200,
            projectOrder(store.createOrder(body, body.key), role),
          );
        }
        const ticketMatch = pathname.match(/^\/api\/tickets\/(\d+)$/);
        if (ticketMatch && req.method === "POST") {
          const id = Number(ticketMatch[1]),
            ticket = store.get("SELECT area FROM tickets WHERE id=?", id);
          if (
            !admin &&
            !(role === "cocina" && ticket?.area === "Cocina") &&
            !(role === "barra" && ticket?.area === "Barra")
          )
            return deny();
          return send(
            res,
            200,
            projectOrder(store.advanceTicket(id, body.status), role),
          );
        }
        const action = pathname.match(
          /^\/api\/orders\/(\d+)\/(pay|deliver|cancel)$/,
        );
        if (action && req.method === "POST") {
          if (!cash) return deny();
          const id = Number(action[1]);
          return send(
            res,
            200,
            projectOrder(
              action[2] === "pay"
                ? store.pay(id, body.method)
                : action[2] === "deliver"
                  ? store.deliver(id)
                  : store.cancel(id, body.reason),
              role,
            ),
          );
        }
        // Todas las siguientes operaciones son exclusivas del administrador.
        if (!admin) return deny();
        if (pathname === "/api/prices" && req.method === "POST")
          return send(
            res,
            200,
            store.changePrice(
              body.ingredientId,
              body.unitCost,
              body.supplierId,
            ),
          );
        if (pathname === "/api/wastes" && req.method === "POST")
          return send(
            res,
            200,
            store.waste(body.ingredientId, body.quantity, body.reason),
          );
        if (pathname === "/api/purchases" && req.method === "POST")
          return send(res, 200, store.createPurchase(body.items, body.reason));
        const receive = pathname.match(/^\/api\/purchases\/(\d+)\/receive$/);
        if (receive && req.method === "POST")
          return send(res, 200, store.receivePurchase(Number(receive[1])));
        if (pathname === "/api/recommendations" && req.method === "POST")
          return send(
            res,
            200,
            store.saveRecommendation(
              recommend(store.state(), body.horizon ?? 1),
            ),
          );
        const review = pathname.match(
          /^\/api\/recommendations\/(\d+)\/review$/,
        );
        if (review && req.method === "POST")
          return send(
            res,
            200,
            store.reviewRecommendation(
              Number(review[1]),
              body.decision,
              body.reason,
            ),
          );
        if (pathname === "/api/demo/price" && req.method === "POST")
          return send(res, 200, store.changePrice("INS-01", 0.056, "PROV-01"));
        if (pathname === "/api/demo/orders" && req.method === "POST")
          return send(res, 200, store.demoOrders({ referenceStates: body.referenceStates === true }));
        if (pathname === "/api/day/close" && req.method === "POST")
          return send(res, 200, store.closeDay());
        if (pathname === "/api/demo/reset" && req.method === "POST") {
          if (body.confirm !== "RESTAURAR")
            throw new Error("Confirmación requerida: RESTAURAR.");
          return send(res, 200, store.reset());
        }
        return send(res, 404, { error: "Ruta no encontrada." });
      }
      if (!["GET", "HEAD"].includes(req.method))
        return send(res, 405, { error: "Método no permitido." });
      let relative;
      try {
        relative = decodeURIComponent(pathname);
      } catch {
        return send(res, 400, { error: "Ruta inválida." });
      }
      const filename = path.resolve(
        publicRoot,
        "." + (relative === "/" ? "/index.html" : relative),
      );
      if (
        !filename.startsWith(publicRoot + path.sep) ||
        relative.includes("\\")
      )
        return send(res, 404, { error: "Archivo no encontrado." });
      try {
        const data = await readFile(filename);
        res.writeHead(200, {
          "Content-Type":
            types[path.extname(filename)] || "application/octet-stream",
          "Cache-Control": "no-cache",
        });
        res.end(req.method === "HEAD" ? undefined : data);
      } catch {
        return send(res, 404, { error: "Archivo no encontrado." });
      }
    } catch (error) {
      const internal =
        error.code?.startsWith("SQLITE") || error instanceof TypeError;
      if (internal) console.error(error);
      send(res, internal ? 500 : 400, {
        error: internal
          ? "No se pudo completar la operación. Revisa los datos e intenta de nuevo."
          : error.message,
      });
    }
  });
}
