import { esc, bs, icon, ingredientOptions } from "./ui.js";
import * as views from "./views.js";
import { commitAndSync, operationKey } from "./operations.js";

const root = document.querySelector("#app"),
  dialog = document.querySelector("#dialog");
const roles = {
  admin: "Administrador",
  caja: "Mesero / Caja",
  cocina: "Cocina",
  barra: "Barra",
};
const defaults = {
  cart: {},
  mode: "mesa",
  table: 3,
  orderKey: operationKey(),
};
let draft;
try {
  draft = JSON.parse(sessionStorage.getItem("valle-draft") || "null");
} catch {}
const ui = {
  ...defaults,
  ...draft,
  filter: "all",
  loginRole: "admin",
  forecast: null,
  lab: null,
  busy: false,
  mobileNav: false,
  orderFilter: "active",
  ticketFilter: { Cocina: "Todos", Barra: "Todos" },
  menuQuery: "",
  stockQuery: "",
  stockAlertsOnly: false,
};
let user = null,
  state = null,
  lastJSON = "",
  online = true,
  toastTimer;
const nav = [
  ["dashboard", "Inicio", "grid", "admin"],
  ["pedidos", "Pedidos y caja", "orders", "admin,caja"],
  ["cocina", "Cocina", "kitchen", "admin,cocina"],
  ["barra", "Barra", "drink", "admin,barra"],
  ["inventario", "Inventario", "box", "admin"],
  ["costos", "Costos y márgenes", "chart", "admin"],
  ["inteligencia", "Sugerencias de compra", "spark", "admin"],
  ["compras", "Compras", "cart", "admin"],
  ["demo", "Demo del jurado", "play", "admin"],
];
const allowed = () => nav.filter((n) => n[3].split(",").includes(user?.role));
const saveDraft = () => {
  try {
    sessionStorage.setItem(
      "valle-draft",
      JSON.stringify({
        cart: ui.cart,
        mode: ui.mode,
        table: ui.table,
        orderKey: ui.orderKey,
      }),
    );
  } catch {}
};
const route = () => location.hash.slice(1) || allowed()[0]?.[0] || "dashboard";
const go = (r) => {
  ui.mobileNav = false;
  if (location.hash === "#" + r) render();
  else location.hash = r;
};

async function api(path, body) {
  let response;
  try {
    response = await fetch("/api" + path, {
      ...(body === undefined
        ? { signal: AbortSignal.timeout(8000) }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
      credentials: "same-origin",
    });
  } catch {
    connection(false);
    throw new Error(body === undefined || path === "/login"
      ? "Comprueba la conexión con el equipo que ejecuta El Valle."
      : "El servidor no confirmó la operación. Al reconectar, revisa el estado antes de repetirla.");
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Respuesta no válida del servidor.");
  }
  if (!response.ok) {
    if (response.status === 401 && path !== "/login") {
      user = null;
      state = null;
      lastJSON = "";
      ui.forecast = null;
      ui.lab = null;
      render();
    }
    throw new Error(result.error || "No se pudo completar la operación.");
  }
  return result;
}
function connection(reachable) {
  online = reachable;
  document.getElementById("network-notice").hidden = reachable;
  const box = document.querySelector(".connection-status");
  if (box) {
    box.classList.toggle("disconnected", !reachable);
    box.querySelector("strong").textContent = reachable ? "Servidor local conectado" : "Sin conexión al servidor";
    box.querySelector("small").textContent = reachable ? "Funciona sin internet" : "Comprueba la red del restaurante";
  }
  const live = document.querySelector(".live-pill");
  if (live) live.textContent = reachable ? "Actualización automática" : "Últimos datos recibidos";
}
function toast(message, error = false) {
  clearTimeout(toastTimer);
  const box = document.querySelector("#toast");
  box.className = `toast show ${error ? "error" : ""}`;
  box.innerHTML =
    icon(error ? "warning" : "check") + `<span>${esc(message)}</span>`;
  toastTimer = setTimeout(() => (box.className = "toast"), 6500);
}
async function refresh(force = false) {
  try {
    const next = await api("/state"),
      json = JSON.stringify(next);
    connection(true);
    const changed = json !== lastJSON;
    state = next;
    if (force || changed) {
      if (
        force ||
        (!dialog.open &&
          !document.activeElement?.matches("input,select,textarea"))
      ) {
        lastJSON = json;
        render();
      }
    }
  } catch (error) {
    if (force) throw error;
  }
}
async function mutate(path, body, message) {
  if (ui.busy) return;
  ui.busy = true;
  document.body.classList.add("busy");
  try {
    if (!online) {
      await api("/health");
      connection(true);
    }
    const outcome = await commitAndSync(
      () => api(path, body),
      async () => {
        dialog.close();
        await refresh(true);
      },
    );
    ui.syncFailed = !outcome.synchronized;
    if (ui.syncFailed) {
      render();
      toast(
        "Operación guardada. No se pudo actualizar la pantalla; reconecta para ver los cambios.",
        true,
      );
    } else if (message) toast(message);
    return outcome.result;
  } catch (error) {
    toast(error.message, true);
    throw error;
  } finally {
    ui.busy = false;
    document.body.classList.remove("busy");
  }
}

function loginView() {
  const details = { admin: "Ventas e inventario", caja: "Pedidos y cobros", cocina: "Preparación de platos", barra: "Preparación de bebidas" };
  return `<main class="login-layout" id="main" tabindex="-1">
    <section class="login-story"><div class="login-brand"><img src="/assets/brand.svg" alt=""><span>El Valle<small>Cochabamba, Bolivia</small></span></div>
      <div class="login-story-copy"><div class="restaurant-name">Silpanchería<br>El Valle</div></div><img class="login-plate" src="/assets/plate.svg" alt="Silpancho cochabambino"></section>
    <section class="login-form-area"><div class="login-form-wrap"><div class="login-mini-brand"><img src="/assets/brand.svg" alt=""> El Valle</div>
      <h1>Entrar al servicio</h1><p class="login-subtitle">Elige tu puesto e ingresa tu PIN.</p><form data-form="login">
        <div class="role-picker" role="group" aria-label="Puesto de trabajo">${Object.entries(roles).map(([r, name]) =>
          `<button type="button" data-action="select-role" data-role="${r}" aria-pressed="${ui.loginRole === r}" class="role-option ${ui.loginRole === r ? "selected" : ""}">
          ${icon({ admin: "chart", caja: "orders", cocina: "kitchen", barra: "drink" }[r])}<span><strong>${name}</strong><small>${details[r]}</small></span></button>`).join("")}</div>
        <label class="field">PIN de acceso<input type="password" name="pin" inputmode="numeric" autocomplete="current-password" required maxlength="100"></label>
        <p class="form-error" role="alert"></p><button class="button primary full" type="submit">Entrar · ${roles[ui.loginRole]} ${icon("arrow")}</button></form>
      <details class="demo-credentials"><summary>Ver PIN de demostración</summary><p>Administrador <b>1234</b> · Caja <b>1111</b><br>Cocina <b>2222</b> · Barra <b>3333</b></p></details>
      <div class="login-local">${icon("check")} Puedes trabajar sin internet si el servidor local está encendido.</div></div></section></main>`;
}

const cartVisibility = new IntersectionObserver(([entry]) => {
  const jump = document.querySelector(".cart-jump");
  if (jump) jump.hidden = entry.isIntersecting;
});
function render() {
  const previous = document.activeElement;
  let selector = "";
  if (root.contains(previous) && previous.dataset.action) {
    const scope = previous.closest(".product-card") ? ".product-card " : previous.closest(".cart-line") ? ".cart-line " : "";
    selector = scope + Object.entries(previous.dataset).map(([key, value]) =>
      `[data-${key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase())}="${CSS.escape(value)}"]`).join("");
  } else if (previous?.id && root.contains(previous)) {
    selector = "#" + CSS.escape(previous.id);
  }
  cartVisibility.disconnect();
  paint();
  const composer = root.querySelector("#cart-panel");
  if (composer) cartVisibility.observe(composer);
  if (selector && !dialog.open) root.querySelector(selector)?.focus({ preventScroll: true });
}
function paint() {
  if (!user) {
    root.innerHTML = loginView();
    return;
  }
  if (!state) {
    root.innerHTML = '<div class="boot">Cargando la jornada…</div>';
    return;
  }
  const current = route(),
    valid =
      current === "nuevo"
        ? ["admin", "caja"].includes(user.role)
        : allowed().some((n) => n[0] === current);
  if (!valid) {
    go(allowed()[0][0]);
    return;
  }
  const names = {
    ...Object.fromEntries(nav.map((n) => [n[0], n[1]])),
    nuevo: "Nuevo pedido",
  };
  const view = {
    dashboard: () => views.dashboard(state),
    pedidos: () => views.orders(state, ui),
    nuevo: () => views.pos(state, ui),
    cocina: () => views.kitchen(state, "Cocina", ui.ticketFilter.Cocina),
    barra: () => views.kitchen(state, "Barra", ui.ticketFilter.Barra),
    inventario: () => views.inventory(state, ui),
    costos: () => views.costs(state),
    inteligencia: () => views.intelligence(state, ui),
    compras: () => views.purchases(state),
    demo: () => views.demo(state),
  }[current];
  root.innerHTML = `<div class="app-shell ${ui.mobileNav ? "nav-open" : ""}"><aside class="sidebar" id="side-nav"><button class="icon-button drawer-close" data-action="toggle-nav" aria-label="Cerrar menú">${icon("close")}</button><a class="brand" href="#${allowed()[0][0]}"><img src="/assets/brand.svg" alt=""><span>El Valle<small>Silpanchería</small></span></a><nav aria-label="Principal">${allowed()
    .map(
      (n, i) =>
        `${user.role === "admin" && (i === 0 || i === 4) ? `<p class="nav-group">${i === 0 ? "Servicio" : "Administración"}</p>` : ""}<a class="nav-item ${current === n[0] || (current === "nuevo" && n[0] === "pedidos") ? "active" : ""} ${n[0] === "demo" ? "demo-nav" : ""}" href="#${n[0]}" ${current === n[0] ? 'aria-current="page"' : ""}>${icon(n[2])}<span>${n[1]}</span>${n[0] === "inventario" && state.alerts.length ? `<b>${state.alerts.length}</b>` : ""}${n[0] === "inteligencia" ? '<i class="ai-dot"></i>' : ""}</a>`,
    )
    .join(
      "",
    )}</nav><div class="sidebar-bottom"><div class="connection-status ${online ? "" : "disconnected"}"><span></span><div><strong>${online ? "Servidor local conectado" : "Sin conexión al servidor"}</strong><small>${online ? "Sin dependencia de internet" : "Revisa que el servidor esté encendido"}</small></div></div><div class="profile"><span class="profile-avatar">${user.role === "admin" ? "AD" : user.role.slice(0, 2).toUpperCase()}</span><span><strong>${esc(user.name)}</strong><small>Sesión de demostración</small></span><button class="icon-button" data-action="logout" aria-label="Cerrar sesión">${icon("logout")}</button></div></div></aside><div class="mobile-scrim" data-action="toggle-nav"></div><div class="workspace" ${ui.mobileNav ? "inert" : ""}><header class="topbar"><button class="icon-button mobile-toggle" data-action="toggle-nav" aria-label="Abrir menú" aria-controls="side-nav" aria-expanded="${ui.mobileNav}">${icon("menu")}</button><div class="breadcrumb">El Valle ${icon("chevron")} <strong>${names[current]}</strong></div><div class="topbar-right"><span class="demo-date">Jornada operativa <strong>${new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeZone: "America/La_Paz" }).format(new Date(state.businessDay + "T12:00:00Z"))}</strong></span>${user.role === "admin" ? `<a href="#inventario" class="notification" aria-label="${state.alerts.length} alertas de inventario">${icon("bell")}${state.alerts.length ? "<span></span>" : ""}</a>` : ""}<span class="topbar-avatar">${user.role === "admin" ? "AD" : user.role.slice(0, 2).toUpperCase()}</span></div></header><main id="main" class="main-content" tabindex="-1">${view()}</main><footer class="workspace-footer"><span>Silpanchería El Valle · Cochabamba</span><span>Hackathon Cochabamba 2026</span></footer></div></div>`;
  applySearch();
  connection(online);
  if (current === "inteligencia" && !ui.forecast && online)
    api("/forecast")
      .then((f) => {
        ui.forecast = f;
        if (route() === "inteligencia") render();
      })
      .catch((e) => toast(e.message, true));
}

function openDialog(title, content, form, submit, attrs = "") {
  dialog.innerHTML = `<form data-form="${form}" ${attrs}><div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button type="button" class="icon-button" data-action="close-dialog" aria-label="Cerrar">${icon("close")}</button></div><div class="dialog-body">${content}</div><p class="form-error" role="alert"></p><div class="dialog-footer"><button type="button" class="button secondary" data-action="close-dialog">Volver</button><button type="submit" class="button primary">${submit}</button></div></form>`;
  dialog.showModal();
}
const reasonField = (
  text = "Motivo",
  placeholder = "Describe brevemente tu decisión",
) =>
  `<label class="field">${text}<textarea name="reason" required minlength="3" maxlength="500" rows="3" placeholder="${placeholder}"></textarea></label>`;
const unitName = unit => ({ g: "gramos", ml: "mililitros", unid: "unidades" })[unit] || unit;
function priceFields() {
  const i = state.ingredients[0];
  return `<p>El costo del menú se actualiza al guardar el precio del proveedor.</p><label class="field">Insumo<select name="ingredientId" id="price-ingredient">${ingredientOptions(state)}</select></label><label class="field"><span id="price-label">Precio de compra (Bs por kg)</span><input name="price" id="price-value" type="number" min="0.0001" step="0.0001" value="${i.unitCost * 1000}" required></label><p id="price-provider" class="help-text">Proveedor: ${esc(i.supplier)}</p>`;
}

document.querySelector(".skip-link").addEventListener("click", (e) => {
  e.preventDefault();
  document.querySelector("#main")?.focus();
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || ui.busy) return;
  const a = el.dataset.action,
    id = el.dataset.id;
  try {
    if (a === "reconnect") {
      el.disabled = true;
      try { await reconnect(); } finally { el.disabled = false; }
    } else if (a === "order-filter") {
      ui.orderFilter = el.dataset.filter;
      render();
    } else if (a === "ticket-filter") {
      ui.ticketFilter[route() === "cocina" ? "Cocina" : "Barra"] = el.dataset.filter;
      render();
    } else if (a === "stock-filter") {
      ui.stockAlertsOnly = !ui.stockAlertsOnly;
      render();
    } else if (a === "jump-cart") {
      const cart = document.getElementById("cart-panel");
      cart.focus({ preventScroll: true });
      cart.scrollIntoView({ block: "start" });
    } else if (a === "close-day")
      openDialog(
        "Cerrar jornada",
        "<p>Debes terminar todos los pedidos. Se conserva el historial, se inicia el día siguiente y el modelo aprende de las ventas entregadas.</p>",
        "close-day",
        "Cerrar e iniciar siguiente día",
      );
    else if (a === "select-role") {
      ui.loginRole = el.dataset.role;
      render();
      root.querySelector(`[data-role="${ui.loginRole}"]`)?.focus();
    } else if (a === "toggle-nav") {
      ui.mobileNav = !ui.mobileNav;
      render();
      root.querySelector(ui.mobileNav ? ".drawer-close" : ".mobile-toggle")?.focus();
    } else if (a === "logout") {
      await api("/logout", {});
      user = null;
      state = null;
      lastJSON = "";
      ui.forecast = null;
      ui.lab = null;
      ui.cart = {};
      ui.orderKey = operationKey();
      saveDraft();
      location.hash = "";
      render();
    } else if (a === "new-order") go("nuevo");
    else if (a === "orders") go("pedidos");
    else if (a === "demo") go("demo");
    else if (a === "go-ai") go("inteligencia");
    else if (a === "filter-menu") {
      ui.filter = el.dataset.filter;
      render();
    } else if (a === "mode") {
      ui.mode = el.dataset.mode;
      saveDraft();
      render();
    } else if (a === "cart-add" || a === "cart-minus") {
      ui.cart[id] = (ui.cart[id] || 0) + (a === "cart-add" ? 1 : -1);
      if (ui.cart[id] <= 0) delete ui.cart[id];
      saveDraft();
      render();
    } else if (a === "confirm-order") {
      const payload = {
        key: ui.orderKey,
        mode: ui.mode,
        table: ui.table,
        items: Object.entries(ui.cart).map(([productId, quantity]) => ({
          productId,
          quantity,
        })),
      };
      const result = await mutate("/orders", payload);
      if (!result) return;
      ui.cart = {};
      ui.menuQuery = "";
      ui.orderFilter = "active";
      ui.orderKey = operationKey();
      saveDraft();
      go("pedidos");
      toast(
        ui.syncFailed
          ? `Pedido #${result.id} guardado. Reconecta para actualizar la pantalla.`
          : `Pedido #${result.id} confirmado. Comandas enviadas e inventario actualizado.`,
        ui.syncFailed,
      );
    } else if (a === "close-dialog") dialog.close();
    else if (a === "ticket-next")
      await mutate(
        `/tickets/${id}`,
        { status: el.dataset.status },
        "Comanda actualizada.",
      );
    else if (a === "pay") {
      const o = state.orders.find((o) => o.id === Number(id));
      openDialog(
        `Cobrar pedido #${id}`,
        `<p class="payment-total">Bs ${bs(o.total)}</p><label class="field">Método de pago<select name="method"><option value="efectivo">Efectivo</option><option value="qr">QR</option><option value="tarjeta">Tarjeta</option></select></label><p class="help-text">Registra el pago recibido. No procesa cobros bancarios.</p>`,
        "pay",
        "Registrar cobro",
        `data-id="${id}"`,
      );
    } else if (a === "deliver")
      await mutate(`/orders/${id}/deliver`, {}, "Pedido entregado.");
    else if (a === "cancel")
      openDialog(
        `Cancelar pedido #${id}`,
        `<p>Los insumos regresarán al inventario. Sólo se permite antes de que empiece la preparación.</p>${reasonField()}`,
        "cancel",
        "Cancelar pedido",
        `data-id="${id}"`,
      );
    else if (a === "price")
      openDialog(
        "Actualizar precio de compra",
        priceFields(),
        "price",
        "Guardar precio",
      );
    else if (a === "waste")
      openDialog(
        "Registrar merma",
        `<p>La cantidad se descontará del stock y quedará en el historial.</p><label class="field">Insumo<select name="ingredientId">${ingredientOptions(state)}</select></label><label class="field"><span>Cantidad perdida (<span class="quantity-unit">${unitName(state.ingredients[0].unit)}</span>)</span><input name="quantity" type="number" min="1" step="1" required></label>${reasonField("Motivo de la pérdida")}`,
        "waste",
        "Registrar merma",
      );
    else if (a === "purchase")
      openDialog(
        "Nueva orden de compra",
        `<p>La orden queda pendiente hasta confirmar la recepción.</p><label class="field">Insumo<select name="ingredientId">${ingredientOptions(state)}</select></label><label class="field"><span>Cantidad a comprar (<span class="quantity-unit">${unitName(state.ingredients[0].unit)}</span>)</span><input name="quantity" type="number" min="1" step="1" required></label>${reasonField("Motivo de la compra")}`,
        "purchase",
        "Crear orden",
      );
    else if (a === "receive")
      openDialog(
        `Recibir orden #${id}`,
        "<p>Confirma que todos los insumos y cantidades de esta orden llegaron. La operación sumará las existencias una sola vez.</p>",
        "receive",
        "Confirmar recepción",
        `data-id="${id}"`,
      );
    else if (a === "recommend")
      openDialog(
        "Preparar propuesta de compra",
        '<p>El modelo utiliza el stock actual, las recetas y jornadas históricas. La propuesta necesita revisión humana.</p><label class="field">Cobertura<select name="horizon"><option value="1">Próxima jornada</option><option value="2">Dos jornadas</option><option value="3">Tres jornadas</option></select></label>',
        "recommend",
        "Generar propuesta",
      );
    else if (a === "review")
      openDialog(
        `${el.dataset.decision === "Aprobada" ? "Aprobar" : "Rechazar"} propuesta #${id}`,
        `<p>${el.dataset.decision === "Aprobada" ? "Revisa cantidades, presupuesto y caducidad. Se creará una orden de compra pendiente; no se contactará al proveedor." : "La propuesta quedará registrada como rechazada."}</p>${reasonField("Justificación de tu revisión")}`,
        "review",
        el.dataset.decision === "Aprobada"
          ? "Aprobar y crear orden"
          : "Rechazar propuesta",
        `data-id="${id}" data-decision="${el.dataset.decision}"`,
      );
    else if (a === "lab") {
      ui.lab = await api("/lab");
      render();
      toast("Evaluación reproducible completada con datos sintéticos.");
    } else if (a === "demo-price")
      await mutate(
        "/demo/price",
        {},
        "Carne actualizada a 56 Bs/kg. Costos recalculados.",
      );
    else if (a === "demo-orders" || a === "demo-reference-orders")
      await mutate(
        "/demo/orders",
        { referenceStates: a === "demo-reference-orders" },
        "Pedidos #101, #102 y #103 registrados.",
      );
    else if (a === "reset")
      openDialog(
        "Restaurar escenario oficial",
        '<p>Se eliminarán pedidos nuevos, cambios de precio, compras, recomendaciones y mermas de esta demo. Se conservará el paquete oficial inicial.</p><label class="field">Escribe RESTAURAR para confirmar<input name="confirm" required pattern="RESTAURAR" autocomplete="off" placeholder="RESTAURAR"></label>',
        "reset",
        "Restaurar escenario",
      );
  } catch (error) {
    if (!document.querySelector("#toast.show"))
      toast(error.message || "No se pudo completar la operación.", true);
  }
});

document.addEventListener("submit", async (e) => {
  const form = e.target.closest("[data-form]");
  if (!form) return;
  e.preventDefault();
  if (ui.busy) return;
  const data = Object.fromEntries(new FormData(form)),
    kind = form.dataset.form,
    id = form.dataset.id;
  try {
    if (kind === "login") {
      const result = await api("/login", { role: ui.loginRole, pin: data.pin });
      user = result.user;
      lastJSON = "";
      ui.forecast = null;
      await refresh(true);
      go(allowed()[0][0]);
      return;
    }
    if (kind === "price") {
      const i = state.ingredients.find((i) => i.id === data.ingredientId);
      await mutate(
        "/prices",
        {
          ingredientId: i.id,
          supplierId: i.supplierId,
          unitCost: Number(data.price) / (i.unit === "unid" ? 1 : 1000),
        },
        "Precio actualizado.",
      );
    } else if (kind === "waste")
      await mutate(
        "/wastes",
        {
          ingredientId: data.ingredientId,
          quantity: Number(data.quantity),
          reason: data.reason,
        },
        "Merma registrada y stock actualizado.",
      );
    else if (kind === "purchase")
      await mutate(
        "/purchases",
        {
          items: [
            {
              ingredientId: data.ingredientId,
              quantity: Number(data.quantity),
            },
          ],
          reason: data.reason,
        },
        "Orden de compra creada.",
      );
    else if (kind === "pay")
      await mutate(
        `/orders/${id}/pay`,
        { method: data.method },
        "Cobro registrado.",
      );
    else if (kind === "cancel")
      await mutate(
        `/orders/${id}/cancel`,
        { reason: data.reason },
        "Pedido cancelado. Insumos devueltos.",
      );
    else if (kind === "receive")
      await mutate(
        `/purchases/${id}/receive`,
        {},
        "Compra recibida. Inventario actualizado.",
      );
    else if (kind === "recommend") {
      ui.forecast = null;
      await mutate(
        "/recommendations",
        { horizon: Number(data.horizon) },
        "Propuesta creada para revisión.",
      );
    } else if (kind === "review")
      await mutate(
        `/recommendations/${id}/review`,
        { decision: form.dataset.decision, reason: data.reason },
        form.dataset.decision === "Aprobada"
          ? "Propuesta aprobada. Orden de compra pendiente creada."
          : "Propuesta rechazada.",
      );
    else if (kind === "close-day") {
      ui.forecast = null;
      await mutate(
        "/day/close",
        {},
        "Nueva jornada iniciada. Historial conservado.",
      );
    } else if (kind === "reset") {
      await mutate(
        "/demo/reset",
        { confirm: data.confirm },
        "Escenario restaurado con los datos oficiales.",
      );
      ui.forecast = null;
      ui.lab = null;
      ui.cart = {};
      ui.orderKey = operationKey();
      saveDraft();
    }
  } catch (error) {
    const box = form.querySelector(".form-error");
    if (box) box.textContent = error.message;
    toast(error.message, true);
  }
});

document.addEventListener("change", (e) => {
  if (e.target.id === "order-table") {
    ui.table = Number(e.target.value);
    saveDraft();
  }
  if (e.target.name === "ingredientId" && dialog.open) {
    const unit = dialog.querySelector(".quantity-unit");
    if (unit) unit.textContent = unitName(state.ingredients.find(i => i.id === e.target.value).unit);
  }
  if (e.target.id === "price-ingredient") {
    const i = state.ingredients.find((i) => i.id === e.target.value);
    document.querySelector("#price-value").value =
      i.unitCost * (i.unit === "unid" ? 1 : 1000);
    document.querySelector("#price-label").textContent =
      `Precio de compra (Bs por ${i.unit === "g" ? "kg" : i.unit === "ml" ? "litro" : "unidad"})`;
    document.querySelector("#price-provider").textContent =
      "Proveedor: " + i.supplier;
  }
});
const searchText = value => value.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function applySearch() {
  const menu = route() === "nuevo";
  const selector = menu ? "[data-product-name]" : "[data-ingredient-name]";
  const empty = document.getElementById(menu ? "menu-empty" : "stock-empty");
  if (!empty) return;
  const query = searchText(menu ? ui.menuQuery : ui.stockQuery);
  let visible = 0;
  for (const row of document.querySelectorAll(selector)) {
    const matches = searchText(menu ? row.dataset.productName : row.dataset.ingredientName).includes(query);
    row.hidden = !matches || (!menu && ui.stockAlertsOnly && row.dataset.low !== "true");
    if (!row.hidden) visible++;
  }
  empty.hidden = visible !== 0;
}
document.addEventListener("input", (e) => {
  if (e.target.id === "menu-search") ui.menuQuery = e.target.value;
  else if (e.target.id === "inventory-search") ui.stockQuery = e.target.value;
  else return;
  applySearch();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
window.addEventListener("hashchange", () => {
  ui.mobileNav = false;
  render();
  document.getElementById("main")?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && ui.mobileNav) {
    ui.mobileNav = false;
    render();
    root.querySelector(".mobile-toggle")?.focus();
  }
});
matchMedia("(min-width: 761px)").addEventListener("change", e => {
  if (e.matches && ui.mobileNav) { ui.mobileNav = false; render(); }
});
async function reconnect() {
  if (!user || !state) {
    const session = await api("/session");
    user = session.user;
    if (!user) { connection(true); render(); return; }
  }
  await refresh(true);
}
let checking = false;
setInterval(async () => {
  if (checking || ui.busy || (!user && online)) return;
  checking = true;
  try { if (user && state) await refresh(); else await reconnect(); }
  catch { /* El aviso permite reintentar también a mano. */ }
  finally { checking = false; }
}, 3000);
if (window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
try {
  await reconnect();
} catch {
  render();
  connection(false);
}
