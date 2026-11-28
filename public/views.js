import {
  esc,
  bs,
  num,
  date,
  time,
  icon,
  badge,
  empty,
  btn,
  title,
  food,
} from "./ui.js";

const location = (o) =>
  o.mode === "llevar" ? "Para llevar" : `Mesa ${o.table}`;
const orderRows = (orders) =>
  orders
    .map(
      (o) =>
        `<tr><td><strong>#${o.id}</strong><small>${time(o.createdAt)}</small></td><td>${esc(location(o))}${o.historical ? "<small>Historial oficial</small>" : ""}</td><td><div class="order-items">${o.items.map((i) => `${i.quantity} × ${esc(i.name)}`).join("<br>")}</div></td><td>${badge(o.status)}</td><td class="numeric"><strong>Bs ${bs(o.total)}</strong><small>${o.paid ? "Cobrado" : "Por cobrar"}</small></td><td>${!o.historical && o.status !== "Cancelado" ? `${!o.paid ? btn("Cobrar", "pay", "small secondary", `data-id="${o.id}"`) : ""}${o.status === "Listo" && o.paid ? btn("Entregar", "deliver", "small primary", `data-id="${o.id}"`) : ""}${o.status === "Pendiente" && !o.paid ? btn(icon("close"), "cancel", "icon-button", `data-id="${o.id}" aria-label="Cancelar pedido ${o.id}"`) : ""}` : ""}</td></tr>`,
    )
    .join("");
const orderTable = (orders) =>
  `<div class="table-scroll" tabindex="0" role="region" aria-label="Pedidos"><table><thead><tr><th>Pedido</th><th>Destino</th><th>Productos</th><th>Estado</th><th class="numeric">Total</th><th>Acciones</th></tr></thead><tbody>${orderRows(orders)}</tbody></table></div>`;

export function dashboard(s) {
  const live = s.orders.filter(
    (o) =>
      !o.historical &&
      o.businessDay === s.businessDay &&
      o.status !== "Cancelado",
  );
  const sold = s.products.map((p) => ({
    ...p,
    count: live.reduce(
      (n, o) =>
        n +
        o.items
          .filter((i) => i.productId === p.id)
          .reduce((n, i) => n + i.quantity, 0),
      0,
    ),
  }));
  const max = Math.max(1, ...sold.map((p) => p.count));
  const pendingAt = area => s.tickets.filter(t => t.area === area && ["Pendiente", "En preparación"].includes(t.status)).length;
  const stations = [
    ["cocina", "kitchen", "Cocina", pendingAt("Cocina"), "comandas por preparar"],
    ["barra", "drink", "Barra", pendingAt("Barra"), "comandas por preparar"],
    ["inventario", "box", "Inventario", s.alerts.length, "insumos bajo el mínimo"],
  ];
  return `${title("Resumen de la jornada", "Ventas y trabajo pendiente en Silpanchería El Valle.", `<div class="button-group">${btn("Cerrar jornada", "close-day", "secondary")}${btn(`${icon("plus")} Nuevo pedido`, "new-order", "primary")}</div>`)}
  <section class="shift-board" aria-label="Accesos al servicio"><div class="shift-label"><img src="/assets/brand.svg" alt=""><h2>Puestos de servicio</h2></div><div class="station-grid">${stations.map(([path, ic, name, count, description]) =>
    `<a class="station-link" href="#${path}"><span class="station-name">${icon(ic)} ${name} ${icon("arrow")}</span><strong>${count}</strong><small>${description}</small></a>`).join("")}</div></section>
  <section class="metrics" aria-label="Resumen de la jornada">
  ${metric("Ventas de la jornada", `<span>Bs</span> ${bs(s.summary.sales)}`, "Pedidos confirmados, antes de cobro", "wallet", "green")}
  ${metric("Pedidos activos", num(s.summary.active), "Entre caja, cocina y barra", "orders", "blue")}
  ${metric("Margen bruto", `${num(s.summary.margin)}<span>%</span>`, "Calculado al confirmar cada pedido", "chart", "gold")}
  ${metric("Insumos en alerta", String(s.alerts.length), s.alerts.length ? "Necesitan reposición" : "Existencias sobre el mínimo", "box", s.alerts.length ? "red" : "green")}
  </section>
  <div class="dashboard-columns"><div class="main-column"><section class="panel"><div class="panel-heading"><div><h2>Ventas por producto</h2><p>Unidades confirmadas durante esta jornada</p></div>${badge("Menú oficial", "muted")}</div><div class="sales-chart">${sold.map((p) => `<div class="bar-row"><span>${esc(p.name)}</span><div class="bar-track"><progress max="${max}" value="${p.count}" aria-label="${esc(p.name)}: ${p.count} unidades"></progress></div><strong>${p.count}</strong></div>`).join("")}</div><div class="panel-foot">${icon("info")} Los pedidos cancelados no cuentan como ventas.</div></section>
  <section class="panel"><div class="panel-heading"><div><h2>Últimos pedidos</h2><p>Pedidos confirmados en esta jornada</p></div><a class="text-link" href="#pedidos">Ver todos ${icon("arrow")}</a></div>${live.length ? orderTable(live.slice(0, 4)) : empty("Aún no hay pedidos hoy", "El primer pedido confirmado aparecerá aquí.", btn("Tomar un pedido", "new-order", "secondary"))}</section></div>
  <aside class="right-column"><section class="intelligence-callout"><div class="callout-icon">${icon("spark")}</div>${badge("IA local", "green")}<h2>Compras sugeridas</h2><p>Transforma el historial de ventas en una propuesta de abastecimiento que tú revisas.</p><button class="text-link" data-action="go-ai">Revisar sugerencias ${icon("arrow")}</button><div class="callout-foot">${icon("check")} Sin internet · Revisión humana</div></section>
  <section class="panel stock-panel"><div class="panel-heading"><h2>Alertas de inventario</h2>${icon("bell")}</div>${s.alerts.length ? s.alerts.map((i) => `<a class="stock-alert" href="#inventario"><span class="ingredient-dot ${i.id === "INS-11" ? "orange" : "meat"}">${icon(i.id === "INS-11" ? "leaf" : "box")}</span><span><strong>${esc(i.name)}</strong><small>Mínimo ${num(i.minStock)} ${i.unit}</small></span><b>${num(i.stock)}<small>${i.unit} disponibles</small></b></a>`).join("") : `<div class="stock-ok">${icon("check")} Stock suficiente en los 13 insumos.<p>Las alertas aparecerán aquí al cruzar el mínimo.</p></div>`}<a class="panel-link" href="#inventario">Revisar inventario ${icon("arrow")}</a></section></aside></div>`;
}
function metric(label, value, note, ic, color) {
  return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-icon ${color}">${icon(ic)}</span></div><strong class="metric-value">${value}</strong><p>${note}</p></article>`;
}

export function orders(s, ui) {
  const active = s.orders.filter(o => !o.historical && !["Entregado", "Cancelado"].includes(o.status));
  const groups = [
    ["active", "En curso", active],
    ["unpaid", "Por cobrar", active.filter(o => !o.paid)],
    ["closed", "Historial", s.orders.filter(o => o.historical || ["Entregado", "Cancelado"].includes(o.status))],
  ];
  const [key, , items] = groups.find(([key]) => key === ui.orderFilter) || groups[0];
  const filters = groups.map(([value, label, orders]) =>
    `<button data-action="order-filter" data-filter="${value}" aria-pressed="${key === value}">${label} <b>${orders.length}</b></button>`
  ).join("");
  return `${title("Pedidos y caja", "Consulta qué falta preparar, cobrar o entregar.", btn(`${icon("plus")} Nuevo pedido`, "new-order", "primary"))}
    <section class="panel order-board"><div class="board-toolbar"><div class="filter-tabs" role="group" aria-label="Mostrar pedidos">${filters}</div><span class="collected">Cobrado hoy <strong>Bs ${bs(s.summary.collected)}</strong></span></div>
    ${items.length ? orderTable(items) : empty(key === "unpaid" ? "Todos los pedidos están cobrados" : key === "closed" ? "Todavía no hay historial" : "No hay pedidos en curso", key === "active" ? "Abre un pedido para enviarlo a cocina o barra." : "Aquí aparecerán los pedidos correspondientes.", key === "active" ? btn("Nuevo pedido", "new-order", "secondary") : "")}</section>`;
}

export function pos(s, ui) {
  const subtotal = Object.entries(ui.cart).reduce(
    (n, [id, q]) => n + (s.products.find((p) => p.id === id)?.price || 0) * q,
    0,
  );
  return `${title("Nuevo pedido", "Añade productos y revisa el destino antes de confirmar.", btn("Ver pedidos", "orders", "secondary"))}<div class="pos-layout"><section class="menu-section"><div class="menu-toolbar"><div class="segmented" aria-label="Filtrar menú">${[
    ["all", "Todo el menú"],
    ["Cocina", "Platos"],
    ["Barra", "Bebidas"],
  ]
    .map(
      ([v, l]) =>
        `<button data-action="filter-menu" data-filter="${v}" aria-pressed="${ui.filter === v}" class="${ui.filter === v ? "selected" : ""}">${l}</button>`,
    )
    .join(
      "",
    )}</div><label class="search-input">${icon("search")}<input id="menu-search" value="${esc(ui.menuQuery)}" placeholder="Buscar un producto" aria-label="Buscar un producto"></label></div><div class="product-grid">${s.products
    .filter((p) => ui.filter === "all" || p.area === ui.filter)
    .map(
      (p) =>
        `<article class="product-card" data-product-name="${esc(p.name.toLowerCase())}"><div class="product-art art-${p.art}">${food(p)}<span class="area-label">${icon(p.area === "Cocina" ? "kitchen" : "drink")} ${p.area}</span></div><div class="product-copy"><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><div class="product-bottom"><strong>Bs ${bs(p.price)}</strong><button class="add-button" data-action="cart-add" data-id="${p.id}" aria-label="Añadir ${esc(p.name)}">${icon("plus")} Añadir</button></div></div></article>`,
    )
    .join("")}</div><p class="search-empty" id="menu-empty" role="status" hidden>Ningún producto coincide. Prueba otro nombre o cambia de categoría.</p></section>
  <aside class="order-composer panel" id="cart-panel" tabindex="-1"><div class="panel-heading"><div><h2>Tu pedido</h2><p>${Object.values(ui.cart).reduce((sum, q) => sum + q, 0)} unidades seleccionadas</p></div>${icon("orders")}</div><div class="composer-body"><div class="segmented mode-segment"><button class="${ui.mode === "mesa" ? "selected" : ""}" data-action="mode" data-mode="mesa" aria-pressed="${ui.mode === "mesa"}">${icon("people")} En mesa</button><button class="${ui.mode === "llevar" ? "selected" : ""}" data-action="mode" data-mode="llevar" aria-pressed="${ui.mode === "llevar"}">${icon("box")} Para llevar</button></div>${ui.mode === "mesa" ? `<label class="field">Número de mesa<select id="order-table">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${ui.table === i + 1 ? "selected" : ""}>Mesa ${i + 1}</option>`).join("")}</select></label>` : '<p class="packing-note">Un envase por plato. Incluido en el costo operativo.</p>'}
  <div class="cart-lines">${
    Object.keys(ui.cart).length
      ? Object.entries(ui.cart)
          .map(([id, q]) => {
            const p = s.products.find((p) => p.id === id);
            return `<div class="cart-line"><div><strong>${esc(p.name)}</strong><small>Bs ${bs(p.price)} c/u</small><div class="quantity-control"><button data-action="cart-minus" data-id="${id}" aria-label="Quitar un ${esc(p.name)}">${icon("minus")}</button><span>${q}</span><button data-action="cart-add" data-id="${id}" aria-label="Añadir un ${esc(p.name)}">${icon("plus")}</button></div></div><strong>Bs ${bs(p.price * q)}</strong></div>`;
          })
          .join("")
      : empty(
          "El pedido está vacío",
          "Añade productos del menú para armar el pedido.",
        )
  }</div><div class="order-total"><span>Total a cobrar</span><strong>Bs ${bs(subtotal)}</strong></div>${btn(`${icon("check")} Confirmar pedido`, "confirm-order", "primary full", Object.keys(ui.cart).length ? "" : "disabled")}<p class="composer-note">${icon("info")} El inventario se descuenta una sola vez al confirmar.</p></div></aside></div>${Object.keys(ui.cart).length ? `<button class="cart-jump" data-action="jump-cart">${icon("orders")} Revisar pedido <strong>Bs ${bs(subtotal)}</strong></button>` : ""}`;
}

export function kitchen(s, area, selected = "Todos") {
  const tickets = s.tickets.filter(
    (t) =>
      t.area === area &&
      t.status !== "Cancelado" &&
      s.orders.find((o) => o.id === t.orderId)?.status !== "Entregado",
  );
  const columns = ["Pendiente", "En preparación", "Listo"];
  return `${title("Comandas de " + area.toLowerCase(), area === "Cocina" ? "Prepara los platos y marca cada comanda al terminar." : "Prepara las bebidas y marca cada comanda al terminar.", `<span class="live-pill"><i></i> Actualización automática</span>`)}<div class="filter-tabs kitchen-filters" role="group" aria-label="Filtrar comandas">${["Todos", ...columns].map(status => `<button data-action="ticket-filter" data-filter="${status}" aria-pressed="${selected === status}">${status === "Todos" ? "Todas" : status} <b>${status === "Todos" ? tickets.length : tickets.filter(t => t.status === status).length}</b></button>`).join("")}</div><div class="kanban ${selected !== "Todos" ? "one-state" : ""}">${columns
    .map(
      (status, index) =>
        `<section class="kanban-column" ${selected !== "Todos" && selected !== status ? "hidden" : ""}><div class="kanban-heading"><span class="state-dot state-${index}"></span><h2>${status}</h2><b>${tickets.filter((t) => t.status === status).length}</b></div>${
          tickets
            .filter((t) => t.status === status)
            .map(
              (t) =>
                `<article class="ticket"><div class="ticket-head"><strong>#${t.orderId}</strong><span>${time(t.createdAt)}</span></div><div class="ticket-location">${icon(t.mode === "mesa" ? "people" : "box")} ${esc(location(t))}</div><div class="ticket-items">${t.items.map((i) => `<div><b>${i.quantity}</b><span>${esc(i.name)}</span></div>`).join("")}</div>${index < 2 ? btn(`${index === 0 ? "Comenzar preparación" : "Marcar como listo"} ${icon("arrow")}`, "ticket-next", index === 0 ? "secondary full" : "primary full", `data-id="${t.id}" data-status="${columns[index + 1]}"`) : '<div class="ready-note">' + icon("check") + " Esperando entrega en caja</div>"}</article>`,
            )
            .join("") ||
          '<div class="column-empty">' +
            icon(index === 2 ? "check" : "clock") +
            "<p>" +
            [
              "Aquí llegan los nuevos pedidos.",
              "Todo está en orden por ahora.",
              "Las comandas listas aparecerán aquí.",
            ][index] +
            "</p></div>"
        }</section>`,
    )
    .join("")}</div>`;
}

export function inventory(s, ui) {
  return `${title("Inventario", "Revisa las existencias y registra las pérdidas o entradas de insumos.", `<div class="button-group">${btn(`${icon("minus")} Registrar merma`, "waste")}${btn(`${icon("plus")} Nueva compra`, "purchase", "primary")}</div>`)}<div class="summary-strip"><span>${icon("box")} <strong>13</strong> insumos oficiales</span><span>${icon("warning")} <strong>${s.alerts.length}</strong> bajo el mínimo</span><span>${icon("leaf")} Historial de pérdidas trazable</span></div><section class="panel"><div class="panel-heading"><h2>Existencias</h2><div class="inventory-tools"><button data-action="stock-filter" class="button small secondary" aria-pressed="${ui.stockAlertsOnly}">Sólo bajo mínimo</button><label class="search-input">${icon("search")}<input id="inventory-search" value="${esc(ui.stockQuery)}" placeholder="Buscar insumo" aria-label="Buscar insumo"></label></div></div><div class="table-scroll" tabindex="0" role="region" aria-label="Existencias por insumo"><table><thead><tr><th>Insumo</th><th>Proveedor</th><th class="numeric">Disponible</th><th class="numeric">Mínimo</th><th>Nivel</th><th class="numeric">Costo unitario</th></tr></thead><tbody>${s.ingredients.map((i) => `<tr data-low="${i.stock < i.minStock}" data-ingredient-name="${esc(i.name.toLowerCase())}"><td><strong>${esc(i.name)}</strong><small>${i.id}</small></td><td>${esc(i.supplier)}</td><td class="numeric stock-number ${i.stock < i.minStock ? "danger-text" : ""}">${num(i.stock)} <small class="inline">${i.unit}</small></td><td class="numeric">${num(i.minStock)} ${i.unit}</td><td><div class="stock-level"><meter min="0" max="${Math.max(i.stock, i.initialStock)}" low="${i.minStock}" high="${Math.max(i.minStock, i.initialStock)}" optimum="${i.initialStock}" value="${i.stock}" aria-label="Stock ${esc(i.name)}"></meter>${badge(i.stock < i.minStock ? "Bajo mínimo" : "Suficiente", i.stock < i.minStock ? "red" : "green")}</div></td><td class="numeric">Bs ${i.unitCost.toFixed(4)} / ${i.unit}</td></tr>`).join("")}</tbody></table></div><p class="search-empty" id="stock-empty" role="status" hidden>Ningún insumo coincide con estos filtros.</p></section><div class="two-columns"><section class="panel"><div class="panel-heading"><h2>Últimos movimientos</h2>${badge("Registro automático")}</div>${
    s.movements.length
      ? `<div class="activity-list">${s.movements
          .slice(0, 12)
          .map(
            (m) =>
              `<div><span class="movement-sign ${m.quantity < 0 ? "out" : "in"}">${icon(m.quantity < 0 ? "minus" : "plus")}</span><span><strong>${esc(m.name)}</strong><small>${esc(m.type)} · ${esc(m.reference)}</small></span><b>${m.quantity > 0 ? "+" : ""}${num(m.quantity)} ${m.unit}</b></div>`,
          )
          .join("")}</div>`
      : empty(
          "Sin movimientos nuevos",
          "Los pedidos, compras y mermas se registran aquí.",
        )
  }</section><section class="panel"><div class="panel-heading"><h2>Mermas registradas</h2>${btn("Registrar", "waste", "small secondary")}</div><div class="activity-list">${s.wastes
    .slice(0, 10)
    .map(
      (w) =>
        `<div><span><strong>${esc(w.name)}</strong><small>${date(w.date)} · ${w.historical ? "Referencia oficial · " : ""}${esc(w.reason)}</small></span><b>−${num(w.quantity)} ${w.unit}<small>Bs ${bs(w.cost)}</small></b></div>`,
    )
    .join(
      "",
    )}</div><div class="panel-foot">El historial oficial no vuelve a descontarse del stock inicial.</div></section></div>`;
}

export function costs(s) {
  return `${title("Costos y márgenes", "Costos por receta y márgenes frente a la variación de precios.", btn(`${icon("chart")} Actualizar precio`, "price", "primary"))}<section class="notice">${icon("info")} Los costos del menú se recalculan al cambiar un insumo. Las ventas conservan el costo que tenían al confirmar el pedido.</section><section class="panel"><div class="panel-heading"><h2>Rentabilidad del menú</h2>${badge("Sin gastos fijos ni impuestos")}</div><div class="table-scroll" tabindex="0" role="region" aria-label="Rentabilidad del menú"><table><thead><tr><th>Producto</th><th class="numeric">Venta</th><th class="numeric">Costo base</th><th class="numeric">Costo actual</th><th class="numeric">Margen base</th><th class="numeric">Margen actual</th><th>Impacto</th></tr></thead><tbody>${s.products.map((p) => `<tr><td><strong>${esc(p.name)}</strong><small>${p.area} · ${p.id}</small></td><td class="numeric">Bs ${bs(p.price)}</td><td class="numeric">Bs ${bs(p.baseCost)}</td><td class="numeric"><strong>Bs ${bs(p.cost)}</strong></td><td class="numeric">${p.baseMargin.toFixed(1)}%</td><td class="numeric"><strong>${p.margin.toFixed(1)}%</strong></td><td>${badge(p.costUnits === p.baseCostUnits ? "Sin cambio" : `${p.margin > p.baseMargin ? "+" : "−"}${Math.abs(p.margin - p.baseMargin).toFixed(1)} pp`, p.costUnits > p.baseCostUnits ? "red" : "green")}</td></tr>`).join("")}</tbody></table></div></section><h2 class="section-title">Costo por receta</h2><div class="recipe-grid">${s.products.map((p) => `<details class="panel recipe"><summary><span><strong>${esc(p.name)}</strong><small>${p.recipe.length} insumos · Bs ${bs(p.cost)} por porción</small></span>${icon("chevron")}</summary><div class="recipe-body">${p.recipe.map((r) => `<div><span>${esc(r.name)}<small>${r.quantity} ${r.unit} × Bs ${r.unitCost.toFixed(4)}</small></span><b>Bs ${bs(r.subtotal)}</b></div>`).join("")}<div class="recipe-total"><strong>Costo exacto</strong><b>Bs ${(p.costUnits / 10000).toFixed(4)}</b></div></div></details>`).join("")}</div><section class="panel"><div class="panel-heading"><h2>Historial de precios</h2><p>PH-04 se mantiene como referencia hasta ejecutar la subida</p></div><div class="table-scroll" tabindex="0" role="region" aria-label="Precios históricos"><table><thead><tr><th>Fecha</th><th>Insumo</th><th>Proveedor</th><th class="numeric">Precio normalizado</th><th>Origen</th></tr></thead><tbody>${s.prices
    .slice(0, 20)
    .map(
      (p) =>
        `<tr><td>${date(p.date)}</td><td>${esc(s.ingredients.find((i) => i.id === p.ingredientId)?.name)}</td><td>${p.supplierId}</td><td class="numeric">Bs ${p.unitCost.toFixed(4)} / ${s.ingredients.find((i) => i.id === p.ingredientId)?.unit}</td><td>${badge(p.referenceOnly ? "Referencia del reto" : "Registrado", p.referenceOnly ? "amber" : "muted")}${p.note ? `<small>${esc(p.note)}</small>` : ""}</td></tr>`,
    )
    .join("")}</tbody></table></div></section>`;
}

function evaluationChart(lab) {
  const points=lab.points.filter(p=>p.product==='Silpancho Clásico');
  const maximum=Math.ceil(Math.max(...points.flatMap(p=>[p.actual,p.predicted]))/10)*10;
  const x=i=>40+i*720/(points.length-1),y=value=>165-value/maximum*140;
  const line=key=>points.map((p,i)=>`${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 800 200" role="img" aria-label="Silpancho Clásico: demanda sintética observada y predicción del modelo en los días 57 a 84"><title>Demanda y predicción, en unidades por jornada</title>${[0,maximum/2,maximum].map(v=>`<line x1="40" x2="760" y1="${y(v)}" y2="${y(v)}" class="chart-grid"/><text x="5" y="${y(v)+4}">${v}</text>`).join('')}<polyline class="chart-actual" points="${line('actual')}"/><polyline class="chart-predicted" points="${line('predicted')}"/>${points.filter((_,i)=>i%7===0||i===points.length-1).map(p=>`<text x="${x(points.indexOf(p))-16}" y="190">Día ${p.dayIndex+1}</text>`).join('')}</svg>`;
}

export function intelligence(s, ui) {
  const r = s.recommendations[0],
    f = ui.forecast,
    lab = ui.lab;
  return `${title("Sugerencias de compra", "Compara la reposición al mínimo con una propuesta basada en las ventas.", btn(`${icon("spark")} Generar propuesta`, "recommend", "primary"))}<section class="ai-intro"><div class="ai-mark">${icon("spark")}</div><div><h2>Cómo revisar una compra</h2><p>El modelo aprende de ventas anteriores y estima demanda. Las recetas convierten esa demanda en insumos. Puedes revisar, aprobar o rechazar cada propuesta antes de comprar.</p></div><span class="local-model">${icon("leaf")} Modelo local<br><small>Sin APIs ni tokens</small></span></section>
  ${
    r
      ? `<section class="panel"><div class="panel-heading"><div><h2>Propuesta de abastecimiento #${r.id}</h2><p>${date(r.createdAt)} · ${r.data.horizon} jornada(s) de cobertura</p></div>${badge(r.status)}</div><div class="inline-warning">${icon("warning")} ${esc(r.data.warning)}</div><div class="table-scroll" tabindex="0" role="region" aria-label="Comparación de compras"><table><thead><tr><th>Insumo</th><th class="numeric">Disponible</th><th class="numeric">En camino</th><th class="numeric">Regla tradicional</th><th class="numeric">Propuesta IA</th><th class="numeric">Costo estimado</th></tr></thead><tbody>${r.data.items
          .filter((i) => i.recommended || i.traditional)
          .map(
            (i) =>
              `<tr><td><strong>${esc(i.name)}</strong><details class="explanation"><summary>Ver explicación</summary><p>${esc(i.explanation)}</p></details></td><td class="numeric">${num(i.stock)} ${i.unit}</td><td class="numeric">${num(i.incoming)} ${i.unit}</td><td class="numeric">${num(i.traditional)} ${i.unit}</td><td class="numeric"><strong>${num(i.recommended)} ${i.unit}</strong><small>${i.urgency}</small></td><td class="numeric">Bs ${bs(i.estimatedCost)}</td></tr>`,
          )
          .join(
            "",
          )}</tbody></table></div><div class="proposal-footer"><span>Compra estimada <strong>Bs ${bs(r.data.total)}</strong></span><div class="button-group">${r.status === "Pendiente" ? btn("Rechazar", "review", "secondary", `data-id="${r.id}" data-decision="Rechazada"`) + btn(`${icon("check")} Revisar y aprobar`, "review", "primary", `data-id="${r.id}" data-decision="Aprobada"`) : `<p>${esc(r.reviewNote)}</p>`}</div></div><details class="model-details"><summary>Supuestos, método y supervisión</summary><p>${esc(r.data.method)}</p><p>Pedidos para llevar: proporción histórica de platos ${num(r.data.takeawayShare * 100)}%. La reserva no considera caducidad ni plazo real de entrega; revisar con el proveedor.</p><p>La aprobación crea una orden pendiente. La recepción es una acción separada.</p></details></section>`
      : `<section class="panel">${empty("Tu primera propuesta empieza aquí", "Genera una recomendación con el stock actual y compárala con reponer al mínimo.", btn(`${icon("spark")} Generar propuesta`, "recommend", "primary"))}</section>`
  }
  <div class="two-columns"><section class="panel"><div class="panel-heading"><div><h2>Próxima jornada</h2><p>Modelo Gamma-Poisson · Datos oficiales</p></div>${badge(`Confianza ${f?.confidence || "baja"}`, "amber")}</div>${f ? `<div class="forecast-list">${f.products.map((p) => `<div><span><strong>${esc(p.name)}</strong><small>${p.observed} unidades observadas</small></span><b>${num(p.mean)}<small>unid. esperadas</small></b></div>`).join("")}</div><div class="panel-foot">${icon("info")} ${f.days} jornada(s) con ventas. ${esc(f.sampleNote)}</div>` : empty("Cargando pronóstico", "Consultando las jornadas anteriores…")}</section><section class="panel method-card"><h2>Cómo se calculan las cantidades</h2><div><span class="method-number">A</span><p><strong>Regla tradicional</strong>Reponer hasta el mínimo cuando el stock cae. No anticipa pedidos.</p></div><div><span class="method-number ai">B</span><p><strong>Modelo aprendido + recetas</strong>Estimar demanda con incertidumbre y sumar una reserva al stock requerido.</p></div><p class="warning-copy">El historial oficial tiene sólo una jornada. Las propuestas son exploratorias; aún no hay evidencia de mejora en el negocio.</p></section></div>
  <section class="panel lab-panel"><div class="panel-heading"><div><h2>Laboratorio de evaluación</h2><p>Regresión ridge entrenada localmente, comparada con promedio móvil</p></div>${badge("Datos sintéticos", "amber")}</div>${
    lab
      ? `<div class="lab-metrics"><div><span>Error absoluto medio · modelo</span><strong>${lab.modelMae.toFixed(2)} <small>unid.</small></strong></div><div><span>Error absoluto medio · regla base</span><strong>${lab.baselineMae.toFixed(2)} <small>unid.</small></strong></div><div><span>Reducción del error en este ensayo</span><strong>${lab.improvement.toFixed(1)}<small>%</small></strong></div></div><p class="lab-protocol">${esc(lab.protocol)} ${lab.points.length} casos de prueba; semilla ${lab.seed}.</p><div class="lab-chart" aria-label="Demanda sintética y predicción">${evaluationChart(lab)}</div><p class="lab-legend"><i></i> Observado sintético <i></i> Modelo entrenado</p><p class="inline-warning">${icon("info")} ${esc(lab.warning)}</p>`
      : `<div class="lab-empty"><p>56 días iniciales para entrenar y 28 para evaluar; cinco productos, sin usar datos futuros.</p>${btn("Ejecutar evaluación", "lab", "secondary")}</div>`
  }</section>${
    s.recommendations.length > 1
      ? `<section class="panel"><div class="panel-heading"><h2>Historial de decisiones</h2></div><div class="activity-list">${s.recommendations
          .slice(1)
          .map(
            (r) =>
              `<div><span><strong>Propuesta #${r.id} · Bs ${bs(r.data.total)}</strong><small>${date(r.createdAt)} · ${esc(r.reviewNote || "Aún sin revisión")}</small></span>${badge(r.status)}${r.status === "Pendiente" ? btn("Rechazar", "review", "small secondary", `data-id="${r.id}" data-decision="Rechazada"`) : ""}</div>`,
          )
          .join("")}</div></section>`
      : ""
  }`;
}

export function purchases(s) {
  return `${title("Órdenes de compra", "Crea una orden y confirma la recepción cuando llegue el proveedor.", btn(`${icon("plus")} Nueva compra`, "purchase", "primary"))}<section class="notice">${icon("info")} Crear o aprobar una orden no aumenta existencias. Confirma la recepción cuando los insumos lleguen al restaurante.</section>${s.purchases.length ? `<div class="purchase-grid">${s.purchases.map((p) => `<article class="panel purchase-card"><div class="panel-heading"><div><h2>Orden de compra #${p.id}</h2><p>${date(p.createdAt)} · ${p.sourceId ? "Propuesta IA #" + p.sourceId : "Compra manual"}</p></div>${badge(p.status)}</div><div class="purchase-items">${p.items.map((i) => `<div><span><strong>${esc(i.name)}</strong><small>${esc(s.suppliers.find((x) => x.id === i.supplierId)?.name)}</small></span><b>${num(i.quantity)} ${i.unit}<small>Bs ${bs(i.cost)}</small></b></div>`).join("")}</div><p class="purchase-reason">${esc(p.reason)}</p><div class="proposal-footer"><strong>Bs ${bs(p.items.reduce((n, i) => n + i.cost, 0))}</strong>${p.status === "Pendiente" ? btn(`${icon("check")} Confirmar recepción`, "receive", "primary", `data-id="${p.id}"`) : badge("Stock actualizado", "green")}</div></article>`).join("")}</div>` : `<section class="panel">${empty("Sin compras pendientes", "Crea una orden manual o revisa una propuesta de inteligencia.", btn("Ver sugerencias de compra", "go-ai", "primary"))}</section>`}`;
}

export function demo(s) {
  const meat = s.ingredients.find((i) => i.id === "INS-01"),
    orange = s.ingredients.find((i) => i.id === "INS-11"),
    pack = s.ingredients.find((i) => i.id === "INS-13"),
    done = s.orders.filter((o) => o.officialDemo).length === 3,
    hasLiveOrders = s.orders.some((o) => !o.historical);
  return `${title("Demo del jurado", "El escenario oficial del jurado, con resultados comprobables.", `<div class="button-group"><a class="button secondary" href="/reference.html">Consultar paquete oficial</a><a class="button secondary" href="/presentation.html" target="_blank" rel="noopener">${icon("play")} Abrir presentación</a></div>`)}<div class="demo-heading"><span>Hackathon Cochabamba 2026</span><h2>Servicio de hora pico</h2><p>Actualiza el precio, registra los tres pedidos y revisa la reposición.</p></div><div class="demo-steps"><section class="panel demo-step"><span class="step-number">1</span><h2>El mercado cambia</h2><p>PROV-01 actualiza la carne de res de <strong>48 a 56 Bs/kg</strong>. Los costos del menú reflejan el cambio inmediatamente.</p>${badge(meat.unitCost === 0.056 ? "Precio actualizado" : "Precio inicial", meat.unitCost === 0.056 ? "green" : "muted")}${btn("Aplicar alza de la carne", "demo-price", "primary full", meat.unitCost === 0.056 ? "disabled" : "")}</section><section class="panel demo-step"><span class="step-number">2</span><h2>Llegan los pedidos</h2><p>#101 Mesa 3 · 6 clásicos + 4 jugos<br>#102 Llevar · 4 clásicos + 4 trancapechos + 2 sodas<br>#103 Mesa 1 · 2 trancapechos + 2 jugos + 2 sodas</p>${badge(done ? "Tres pedidos registrados" : hasLiveOrders ? "Ya hay pedidos en esta instancia" : "Inventario inicial", done ? "green" : "muted")}${btn("Ingresar los tres pedidos", "demo-orders", "primary full", hasLiveOrders ? "disabled" : "")}${hasLiveOrders ? "" : btn("Ingresar con los estados del paquete", "demo-reference-orders", "secondary full")}</section><section class="panel demo-step"><span class="step-number">3</span><h2>Una decisión mejor informada</h2><p>Revisa alertas, márgenes y una recomendación de compra comparada con la reposición tradicional al mínimo.</p>${badge("Revisión del administrador", "muted")}${btn(`${icon("spark")} Ver sugerencias de compra`, "go-ai", "primary full")}</section></div><section class="panel"><div class="panel-heading"><h2>Comprobación del escenario</h2>${badge(done ? "Resultados actuales" : "Valores iniciales", done ? "green" : "muted")}</div><div class="demo-results">${[
    [
      "Carne de res",
      `${num(meat.stock)} g`,
      "Esperado: 440 g",
      meat.stock === 440,
    ],
    [
      "Naranja fresca",
      `${num(orange.stock)} g`,
      "Esperado: 500 g",
      orange.stock === 500,
    ],
    [
      "Envases disponibles",
      `${pack.stock} unid.`,
      "Esperado: 92 (8 consumidos)",
      pack.stock === 92,
    ],
    [
      "Ventas registradas",
      `Bs ${bs(s.summary.sales)}`,
      "Esperado: Bs 504,00",
      s.summary.sales === 504,
    ],
  ]
    .map(
      ([l, v, e, ok]) =>
        `<div><span>${l}</span><strong>${v}</strong><small class="${ok ? "success-text" : ""}">${ok ? "✓ " : ""}${e}</small></div>`,
    )
    .join(
      "",
    )}</div></section><div class="demo-bottom"><div><h3>Repetir desde el inicio</h3><p>La restauración elimina los movimientos de esta demo y vuelve al paquete oficial.</p></div>${btn(`${icon("refresh")} Restaurar escenario`, "reset", "danger-outline")}</div><section class="panel"><div class="panel-heading"><h2>Trazabilidad de la operación</h2><a class="text-link" href="/api/export" download>Descargar respaldo ${icon("down")}</a></div><div class="audit-list">${s.audit
    .slice(0, 14)
    .map(
      (a) =>
        `<div><time>${time(a.created_at)}</time><strong>${esc(a.action)}</strong><span>${esc(a.detail)}</span><small>${esc(a.actor)}</small></div>`,
    )
    .join("")}</div></section>`;
}
