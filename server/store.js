import { DatabaseSync } from "node:sqlite";
import { EventEmitter } from "node:events";
import { boliviaTimestamp as now } from "./time.js";
import { priceNotes, wasteReasons } from "./reference.js";
import {
  BUSINESS_DAY,
  suppliers,
  ingredients,
  products,
  recipeQuantities,
  priceHistory,
  historicalOrders,
  demoOrders,
  historicalWastes,
} from "./seed.js";

export const money = (units) =>
  Math.round((units / 10000 + Number.EPSILON) * 100) / 100;
const quantity = (value) => {
  if (!Number.isSafeInteger(value) || value <= 0 || value > 10000000)
    throw new Error("Cantidad inválida: ingresa un entero positivo.");
  return value;
};
const note = (value) => {
  if (
    typeof value !== "string" ||
    value.trim().length < 3 ||
    value.length > 500
  )
    throw new Error("Indica un motivo de 3 a 500 caracteres.");
  return value.trim();
};

class Store {
  constructor(filename) {
    this.changes = new EventEmitter();
    this.db = new DatabaseSync(filename);
    this.db
      .exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS suppliers(id TEXT PRIMARY KEY,name TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS ingredients(id TEXT PRIMARY KEY,name TEXT NOT NULL,unit TEXT NOT NULL,supplier_id TEXT REFERENCES suppliers(id),cost_units INTEGER NOT NULL CHECK(cost_units>0),base_cost INTEGER NOT NULL,stock INTEGER NOT NULL CHECK(stock>=0),initial_stock INTEGER NOT NULL,min_stock INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT,area TEXT NOT NULL,price_units INTEGER NOT NULL,art TEXT);
      CREATE TABLE IF NOT EXISTS recipes(product_id TEXT REFERENCES products(id),ingredient_id TEXT REFERENCES ingredients(id),quantity INTEGER NOT NULL,PRIMARY KEY(product_id,ingredient_id));
      CREATE TABLE IF NOT EXISTS prices(id TEXT PRIMARY KEY,ingredient_id TEXT REFERENCES ingredients(id),supplier_id TEXT REFERENCES suppliers(id),date TEXT NOT NULL,cost_units INTEGER NOT NULL,reference_only INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,idempotency TEXT UNIQUE NOT NULL,fingerprint TEXT NOT NULL,mode TEXT NOT NULL,table_number INTEGER,status TEXT NOT NULL,paid INTEGER DEFAULT 0,payment_method TEXT,created_at TEXT NOT NULL,business_day TEXT NOT NULL,historical INTEGER DEFAULT 0,total_units INTEGER NOT NULL,cost_units INTEGER NOT NULL,consumption TEXT NOT NULL,cancel_reason TEXT);
      CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY,order_id INTEGER REFERENCES orders(id),product_id TEXT REFERENCES products(id),quantity INTEGER NOT NULL,price_units INTEGER NOT NULL,cost_units INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,order_id INTEGER REFERENCES orders(id),area TEXT NOT NULL,status TEXT NOT NULL,updated_at TEXT NOT NULL,received_at TEXT NOT NULL,UNIQUE(order_id,area));
      CREATE TABLE IF NOT EXISTS movements(id INTEGER PRIMARY KEY,ingredient_id TEXT REFERENCES ingredients(id),quantity INTEGER NOT NULL,type TEXT NOT NULL,reference TEXT NOT NULL,created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS wastes(id TEXT PRIMARY KEY,ingredient_id TEXT REFERENCES ingredients(id),quantity INTEGER NOT NULL,reason TEXT NOT NULL,date TEXT NOT NULL,historical INTEGER DEFAULT 0,cost_units INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY,items TEXT NOT NULL,reason TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,received_at TEXT,source_id INTEGER UNIQUE);
      CREATE TABLE IF NOT EXISTS recommendations(id INTEGER PRIMARY KEY,data TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,review_note TEXT);
      CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,detail TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL);
    `);
    if (!this.all("PRAGMA table_info(tickets)").some((c) => c.name === "received_at")) {
      // El primer descuento guarda el instante real incluso para la carga con horas oficiales.
      this.atomic(() => {
        this.db.exec(`ALTER TABLE tickets ADD COLUMN received_at TEXT;
          UPDATE tickets SET received_at=COALESCE(
            (SELECT created_at FROM movements WHERE type='venta' AND reference='PED-' || tickets.order_id ORDER BY id LIMIT 1),
            (SELECT created_at FROM orders WHERE id=tickets.order_id))`);
      });
    }
    if (!this.get("SELECT value FROM meta WHERE key=?", "seeded")) this.seed();
  }
  all(sql, ...params) {
    return this.db.prepare(sql).all(...params);
  }
  get(sql, ...params) {
    return this.db.prepare(sql).get(...params);
  }
  run(sql, ...params) {
    return this.db.prepare(sql).run(...params);
  }
  get version() {
    return Number(this.get("SELECT value FROM meta WHERE key='version'")?.value ?? 0);
  }
  atomic(fn) {
    if (this.inTransaction) return fn();
    this.db.exec("BEGIN IMMEDIATE");
    this.inTransaction = true;
    let result, nextVersion;
    try {
      const previous = this.version;
      const before = this.get("SELECT total_changes() AS n").n;
      result = fn();
      if (this.get("SELECT total_changes() AS n").n !== before) {
        nextVersion = previous + 1;
        this.run("INSERT OR REPLACE INTO meta(key,value) VALUES('version',?)", String(nextVersion));
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    } finally {
      this.inTransaction = false;
    }
    if (nextVersion !== undefined) this.changes.emit("change", nextVersion);
    return result;
  }
  audit(action, detail, actor = "sistema") {
    this.run(
      "INSERT INTO audit(action,detail,actor,created_at) VALUES(?,?,?,?)",
      action,
      detail,
      actor,
      now(),
    );
  }
  seed() {
    this.atomic(() => {
      this.run("INSERT INTO meta VALUES(?,?)", "seeded", "1");
      this.run("INSERT INTO meta VALUES(?,?)", "businessDay", BUSINESS_DAY);
      for (const row of suppliers)
        this.run("INSERT INTO suppliers VALUES(?,?)", ...row);
      for (const [id, name, unit, supplier, cost, stock, min] of ingredients)
        this.run(
          "INSERT INTO ingredients VALUES(?,?,?,?,?,?,?,?,?)",
          id,
          name,
          unit,
          supplier,
          cost,
          cost,
          stock,
          stock,
          min,
        );
      for (const row of products)
        this.run("INSERT INTO products VALUES(?,?,?,?,?,?)", ...row);
      recipeQuantities.forEach((r, i) => {
        for (const [n, q] of Object.entries(r))
          this.run(
            "INSERT INTO recipes VALUES(?,?,?)",
            products[i][0],
            `INS-${n.padStart(2, "0")}`,
            q,
          );
      });
      for (const [id, ins, prov, date, cost] of priceHistory)
        this.run(
          "INSERT INTO prices VALUES(?,?,?,?,?,?)",
          id,
          ins,
          prov,
          date,
          cost,
          id === "PH-04" ? 1 : 0,
        );
      for (const o of historicalOrders)
        this.createOrder(o, "history-" + o.id, {
          historical: true,
          id: o.id,
          at: o.at,
        });
      for (const [id, date, ins, q, reason] of historicalWastes)
        this.run(
          "INSERT INTO wastes VALUES(?,?,?,?,?,?,?)",
          id,
          ins,
          q,
          reason,
          date,
          1,
          this.ingredient(ins).cost_units * q,
        );
      this.audit(
        "inicialización",
        "Paquete oficial cargado. Historial no reaplicado a existencias.",
      );
    });
  }
  reset() {
    this.atomic(() => {
      for (const table of [
        "audit",
        "recommendations",
        "purchases",
        "wastes",
        "movements",
        "tickets",
        "order_items",
        "orders",
        "prices",
        "recipes",
        "products",
        "ingredients",
        "suppliers",
        "meta",
      ])
        this.db.exec(`DELETE FROM ${table}`);
      this.db.exec("DELETE FROM sqlite_sequence WHERE name='orders'");
      this.seed();
      this.audit(
        "restauración",
        "Restauración explícita del escenario inicial.",
        "admin",
      );
    });
    return this.state();
  }
  ingredient(id) {
    const i = this.get("SELECT * FROM ingredients WHERE id=?", id);
    if (!i) throw new Error("Insumo no encontrado.");
    return i;
  }
  menu() {
    return this.all("SELECT * FROM products ORDER BY id").map((p) => {
      const recipe = this.all(
        "SELECT r.ingredient_id AS ingredientId,r.quantity,i.name,i.unit,i.cost_units AS costUnits,i.base_cost AS baseCost FROM recipes r JOIN ingredients i ON i.id=r.ingredient_id WHERE product_id=? ORDER BY i.id",
        p.id,
      );
      const costUnits = recipe.reduce(
          (s, r) => s + r.quantity * r.costUnits,
          0,
        ),
        base = recipe.reduce((s, r) => s + r.quantity * r.baseCost, 0);
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        area: p.area,
        price: money(p.price_units),
        priceUnits: p.price_units,
        art: p.art,
        cost: money(costUnits),
        costUnits,
        baseCost: money(base),
        baseCostUnits: base,
        margin: (100 * (p.price_units - costUnits)) / p.price_units,
        baseMargin: (100 * (p.price_units - base)) / p.price_units,
        recipe: recipe.map((r) => ({
          ...r,
          unitCost: r.costUnits / 10000,
          subtotal: money(r.quantity * r.costUnits),
        })),
      };
    });
  }
  createOrder(input, key, options = {}) {
    return this.atomic(() => {
      if (typeof key !== "string" || key.length < 3 || key.length > 160)
        throw new Error("Clave de operación inválida.");
      if (!input || !["mesa", "llevar"].includes(input.mode))
        throw new Error("Selecciona mesa o para llevar.");
      if (
        input.mode === "mesa" &&
        (!Number.isInteger(input.table) || input.table < 1 || input.table > 50)
      )
        throw new Error("Indica una mesa entre 1 y 50.");
      if (
        !Array.isArray(input.items) ||
        !input.items.length ||
        input.items.length > 50
      )
        throw new Error("Añade al menos un producto.");
      const merged = new Map();
      for (const item of input.items) {
        if (typeof item.productId !== "string")
          throw new Error("Producto inválido.");
        quantity(item.quantity);
        merged.set(
          item.productId,
          (merged.get(item.productId) || 0) + item.quantity,
        );
      }
      const items = [...merged]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([productId, q]) => ({ productId, quantity: quantity(q) }));
      const table = input.mode === "mesa" ? input.table : null,
        fingerprint = JSON.stringify({ mode: input.mode, table, items });
      const previous = this.get(
        "SELECT * FROM orders WHERE idempotency=?",
        key,
      );
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new Error("Clave de operación reutilizada con otro pedido.");
        return this.order(previous.id);
      }
      const menu = this.menu(),
        consumption = {},
        lines = [];
      let total = 0,
        cost = 0;
      for (const item of items) {
        const product = menu.find((p) => p.id === item.productId);
        if (!product) throw new Error("Producto no encontrado.");
        for (const r of product.recipe)
          consumption[r.ingredientId] =
            (consumption[r.ingredientId] || 0) + r.quantity * item.quantity;
        const packing =
          input.mode === "llevar" && product.area === "Cocina"
            ? this.ingredient("INS-13").cost_units
            : 0;
        if (packing)
          consumption["INS-13"] = (consumption["INS-13"] || 0) + item.quantity;
        total += product.priceUnits * item.quantity;
        cost += (product.costUnits + packing) * item.quantity;
        lines.push({
          ...item,
          product,
          costUnits: product.costUnits + packing,
        });
      }
      if (!options.historical)
        for (const [id, q] of Object.entries(consumption)) {
          const i = this.ingredient(id);
          if (i.stock < q)
            throw new Error(
              `Stock insuficiente de ${i.name}: disponible ${i.stock} ${i.unit}, requerido ${q}.`,
            );
        }
      const at = options.at || now(),
        businessDay = options.historical
          ? at.slice(0, 10)
          : this.get("SELECT value FROM meta WHERE key='businessDay'").value;
      const result = this.run(
        "INSERT INTO orders(id,idempotency,fingerprint,mode,table_number,status,paid,created_at,business_day,historical,total_units,cost_units,consumption) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        options.id ?? null,
        key,
        fingerprint,
        input.mode,
        table,
        options.historical ? "Entregado" : "Pendiente",
        options.historical ? 1 : 0,
        at,
        businessDay,
        options.historical ? 1 : 0,
        total,
        cost,
        JSON.stringify(consumption),
      );
      const id = Number(result.lastInsertRowid);
      for (const line of lines)
        this.run(
          "INSERT INTO order_items(order_id,product_id,quantity,price_units,cost_units) VALUES(?,?,?,?,?)",
          id,
          line.productId,
          line.quantity,
          line.product.priceUnits,
          line.costUnits,
        );
      if (!options.historical) {
        const receivedAt = now();
        for (const area of new Set(lines.map((l) => l.product.area)))
          this.run(
            "INSERT INTO tickets(order_id,area,status,updated_at,received_at) VALUES(?,?,?,?,?)",
            id,
            area,
            "Pendiente",
            receivedAt,
            receivedAt,
          );
        for (const [ins, q] of Object.entries(consumption))
          this.move(ins, -q, "venta", `PED-${id}`);
        this.audit(
          "pedido",
          `PED-${id}: ${money(total)} Bs, ${input.mode}`,
          "caja",
        );
      }
      return this.order(id);
    });
  }
  order(id) {
    const o = this.get("SELECT * FROM orders WHERE id=?", id);
    if (!o) throw new Error("Pedido no encontrado.");
    return {
      id: o.id,
      mode: o.mode,
      table: o.table_number,
      status: o.status,
      paid: !!o.paid,
      paymentMethod: o.payment_method,
      createdAt: o.created_at,
      businessDay: o.business_day,
      historical: !!o.historical,
      officialDemo: o.idempotency === "demo-" + o.id,
      total: money(o.total_units),
      cost: money(o.cost_units),
      consumption: JSON.parse(o.consumption),
      cancelReason: o.cancel_reason,
      items: this.all(
        "SELECT oi.product_id AS productId,p.name,p.area,oi.quantity,oi.price_units AS priceUnits,oi.cost_units AS costUnits FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE order_id=? ORDER BY oi.id",
        id,
      ).map((i) => ({
        ...i,
        price: money(i.priceUnits),
        cost: money(i.costUnits),
      })),
    };
  }
  move(id, delta, type, ref) {
    const i = this.ingredient(id);
    if (i.stock + delta < 0)
      throw new Error(`Stock insuficiente de ${i.name}.`);
    this.run("UPDATE ingredients SET stock=stock+? WHERE id=?", delta, id);
    this.run(
      "INSERT INTO movements(ingredient_id,quantity,type,reference,created_at) VALUES(?,?,?,?,?)",
      id,
      delta,
      type,
      ref,
      now(),
    );
  }
  changePrice(id, value, supplierId) {
    return this.atomic(() => {
      const i = this.ingredient(id);
      if (i.supplier_id !== supplierId)
        throw new Error("El proveedor no suministra este insumo.");
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value <= 0 ||
        value > 10000 ||
        Math.round(value * 10000) < 1
      )
        throw new Error(
          "Precio inválido. Debe ser positivo con hasta 4 decimales.",
        );
      const units = Math.round(value * 10000);
      if (i.cost_units === units) return this.menu();
      this.run("UPDATE ingredients SET cost_units=? WHERE id=?", units, id);
      this.run(
        "INSERT INTO prices VALUES(?,?,?,?,?,0)",
        crypto.randomUUID(),
        id,
        supplierId,
        now(),
        units,
      );
      this.audit(
        "precio",
        `${id}: ${i.cost_units / 10000} > ${units / 10000} Bs/${i.unit}`,
        "admin",
      );
      return this.menu();
    });
  }
  demoOrders({ referenceStates = false } = {}) {
    return this.atomic(() => {
      if (this.get("SELECT id FROM orders WHERE historical=0 LIMIT 1"))
        throw new Error(
          "El escenario ya fue ejecutado o existen pedidos nuevos. Restaura la demo antes de repetir.",
        );
      const day = this.get("SELECT value FROM meta WHERE key='businessDay'").value;
      return demoOrders.map((o) => {
        const created = this.createOrder(o, "demo-" + o.id, {
          id: o.id,
          at: day === BUSINESS_DAY ? o.at : undefined,
        });
        if (!referenceStates || o.referenceStatus === "Pendiente") return created;
        for (const ticket of this.all("SELECT id FROM tickets WHERE order_id=?", o.id)) {
          this.advanceTicket(ticket.id, "En preparación");
          if (o.referenceStatus === "Listo") this.advanceTicket(ticket.id, "Listo");
        }
        return this.order(o.id);
      });
    });
  }
  advanceTicket(id, next) {
    return this.atomic(() => {
      const ticket = this.get("SELECT * FROM tickets WHERE id=?", id);
      if (!ticket) throw new Error("Comanda no encontrada.");
      const transitions = {
        Pendiente: "En preparación",
        "En preparación": "Listo",
      };
      if (transitions[ticket.status] !== next)
        throw new Error("Transición de estado no permitida.");
      this.run(
        "UPDATE tickets SET status=?,updated_at=? WHERE id=?",
        next,
        now(),
        id,
      );
      const states = this.all(
        "SELECT status FROM tickets WHERE order_id=?",
        ticket.order_id,
      ).map((x) => x.status);
      const status = states.every((x) => x === "Listo")
        ? "Listo"
        : "En preparación";
      this.run(
        "UPDATE orders SET status=? WHERE id=?",
        status,
        ticket.order_id,
      );
      this.audit(
        "comanda",
        `PED-${ticket.order_id} / ${ticket.area}: ${next}`,
        ticket.area,
      );
      return this.order(ticket.order_id);
    });
  }
  pay(id, method) {
    return this.atomic(() => {
      const o = this.order(id);
      if (o.paid) throw new Error("El pedido ya fue cobrado.");
      if (o.status === "Cancelado") throw new Error("Pedido cancelado.");
      if (!["efectivo", "qr", "tarjeta"].includes(method))
        throw new Error("Método de pago inválido.");
      this.run(
        "UPDATE orders SET paid=1,payment_method=? WHERE id=?",
        method,
        id,
      );
      this.audit("cobro", `PED-${id}: ${o.total} Bs (${method})`, "caja");
      return this.order(id);
    });
  }
  deliver(id) {
    return this.atomic(() => {
      const o = this.order(id);
      if (o.status !== "Listo")
        throw new Error("Todas las áreas deben estar listas.");
      if (!o.paid) throw new Error("Cobra el pedido antes de entregarlo.");
      this.run("UPDATE orders SET status='Entregado' WHERE id=?", id);
      this.audit("entrega", `PED-${id}`, "caja");
      return this.order(id);
    });
  }
  cancel(id, reason) {
    return this.atomic(() => {
      reason = note(reason);
      const o = this.order(id);
      if (o.status === "Cancelado") throw new Error("Pedido ya cancelado.");
      if (o.historical || o.paid || o.status !== "Pendiente")
        throw new Error(
          "No se puede cancelar un pedido cobrado o en preparación.",
        );
      for (const [ins, q] of Object.entries(o.consumption))
        this.move(ins, q, "cancelación", `PED-${id}`);
      this.run(
        "UPDATE orders SET status='Cancelado',cancel_reason=? WHERE id=?",
        reason,
        id,
      );
      this.run("UPDATE tickets SET status='Cancelado' WHERE order_id=?", id);
      this.audit("cancelación", `PED-${id}: ${reason}`, "caja");
      return this.order(id);
    });
  }
  waste(id, q, reason) {
    return this.atomic(() => {
      quantity(q);
      reason = note(reason);
      const i = this.ingredient(id),
        wid = crypto.randomUUID();
      this.move(id, -q, "merma", reason);
      this.run(
        "INSERT INTO wastes VALUES(?,?,?,?,?,?,?)",
        wid,
        id,
        q,
        reason,
        now(),
        0,
        q * i.cost_units,
      );
      this.audit("merma", `${id}: ${q} ${i.unit}, ${reason}`, "admin");
      return { id: wid };
    });
  }
  createPurchase(items, reason, sourceId = null) {
    return this.atomic(() => {
      reason = note(reason);
      if (!Array.isArray(items) || items.length < 1 || items.length > 13)
        throw new Error("Selecciona insumos para comprar.");
      const seen = new Set();
      const lines = items.map((l) => {
        quantity(l.quantity);
        const i = this.ingredient(l.ingredientId);
        if (seen.has(i.id)) throw new Error("Insumo duplicado.");
        seen.add(i.id);
        return {
          ingredientId: i.id,
          name: i.name,
          unit: i.unit,
          supplierId: i.supplier_id,
          quantity: l.quantity,
          unitCost: i.cost_units / 10000,
          cost: money(l.quantity * i.cost_units),
        };
      });
      const r = this.run(
        "INSERT INTO purchases(items,reason,status,created_at,source_id) VALUES(?,?,'Pendiente',?,?)",
        JSON.stringify(lines),
        reason,
        now(),
        sourceId,
      );
      this.audit("compra", `Orden ${r.lastInsertRowid}: ${reason}`, "admin");
      return { id: Number(r.lastInsertRowid), items: lines };
    });
  }
  receivePurchase(id) {
    return this.atomic(() => {
      const p = this.get("SELECT * FROM purchases WHERE id=?", id);
      if (!p) throw new Error("Compra no encontrada.");
      if (p.status !== "Pendiente") throw new Error("Compra ya recibida.");
      for (const l of JSON.parse(p.items))
        this.move(l.ingredientId, l.quantity, "compra", `OC-${id}`);
      this.run(
        "UPDATE purchases SET status='Recibida',received_at=? WHERE id=?",
        now(),
        id,
      );
      this.audit("recepción", `OC-${id}`, "admin");
      return { id };
    });
  }
  saveRecommendation(data) {
    return this.atomic(() => {
      const r = this.run(
        "INSERT INTO recommendations(data,status,created_at) VALUES(?,'Pendiente',?)",
        JSON.stringify(data),
        now(),
      );
      this.audit(
        "recomendación",
        `Propuesta ${r.lastInsertRowid} generada, requiere revisión.`,
        "IA local",
      );
      return { id: Number(r.lastInsertRowid), ...data };
    });
  }
  reviewRecommendation(id, decision, reason) {
    return this.atomic(() => {
      reason = note(reason);
      if (!["Aprobada", "Rechazada"].includes(decision))
        throw new Error("Decisión inválida.");
      const r = this.get("SELECT * FROM recommendations WHERE id=?", id);
      if (!r) throw new Error("Recomendación no encontrada.");
      if (r.status !== "Pendiente")
        throw new Error("Recomendación ya revisada.");
      const data = JSON.parse(r.data);
      let purchase = null;
      if (decision === "Aprobada") {
        const current = this.state();
        const snapshot = current.ingredients.map((i) => [
          i.id,
          i.stock,
          i.unitCost,
        ]);
        const pending = current.purchases
          .filter((p) => p.status === "Pendiente")
          .map((p) => p.id);
        if (
          JSON.stringify(snapshot) !== JSON.stringify(data.snapshot) ||
          JSON.stringify(pending) !== JSON.stringify(data.purchaseSnapshot) ||
          (data.businessDay && data.businessDay !== current.businessDay)
        )
          throw new Error(
            "Propuesta desactualizada: cambiaron existencias, precios, jornada o compras pendientes. Genera una nueva propuesta.",
          );
        const items = data.items
          .filter((i) => i.recommended > 0)
          .map((i) => ({ ingredientId: i.id, quantity: i.recommended }));
        if (!items.length)
          throw new Error("No hay cantidades pendientes de compra.");
        purchase = this.createPurchase(items, reason, id);
      }
      this.run(
        "UPDATE recommendations SET status=?,review_note=? WHERE id=?",
        decision,
        reason,
        id,
      );
      this.audit(
        "revisión IA",
        `Propuesta ${id}: ${decision}. ${reason}`,
        "admin",
      );
      return { id, purchase };
    });
  }
  closeDay() {
    return this.atomic(() => {
      if (
        this.get(
          "SELECT id FROM orders WHERE historical=0 AND status NOT IN ('Entregado','Cancelado') LIMIT 1",
        )
      )
        throw new Error(
          "Existen pedidos activos. Cobra y entrega o cancela antes de cerrar la jornada.",
        );
      const previous = this.get(
        "SELECT value FROM meta WHERE key='businessDay'",
      ).value;
      const next = new Date(previous + "T12:00:00Z");
      next.setUTCDate(next.getUTCDate() + 1);
      const day = next.toISOString().slice(0, 10);
      this.run("UPDATE meta SET value=? WHERE key='businessDay'", day);
      this.audit(
        "cierre de jornada",
        `${previous} cerrada. Nueva jornada ${day}.`,
        "admin",
      );
      return { businessDay: day };
    });
  }
  state() {
    const products = this.menu(),
      orders = this.all("SELECT id FROM orders ORDER BY id DESC").map((o) =>
        this.order(o.id),
      );
    const ins = this.all(
      "SELECT i.*,s.name AS supplier_name FROM ingredients i JOIN suppliers s ON s.id=i.supplier_id ORDER BY i.id",
    ).map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit,
      supplierId: i.supplier_id,
      supplier: i.supplier_name,
      unitCost: i.cost_units / 10000,
      baseUnitCost: i.base_cost / 10000,
      stock: i.stock,
      initialStock: i.initial_stock,
      minStock: i.min_stock,
    }));
    const tickets = this.all("SELECT * FROM tickets ORDER BY order_id,id").map(
      (t) => {
        const o = orders.find((o) => o.id === t.order_id);
        return {
          id: t.id,
          orderId: t.order_id,
          area: t.area,
          status: t.status,
          updatedAt: t.updated_at,
          receivedAt: t.received_at,
          mode: o.mode,
          table: o.table,
          createdAt: o.createdAt,
          items: o.items.filter((i) => i.area === t.area),
        };
      },
    );
    const businessDay = this.get(
      "SELECT value FROM meta WHERE key='businessDay'",
    ).value;
    const live = orders.filter(
        (o) =>
          !o.historical &&
          o.businessDay === businessDay &&
          o.status !== "Cancelado",
      ),
      sales = live.reduce((s, o) => s + o.total, 0),
      cost = live.reduce((s, o) => s + o.cost, 0);
    return {
      businessDay,
      version: this.version,
      products,
      ingredients: ins,
      suppliers: this.all("SELECT * FROM suppliers"),
      orders,
      tickets,
      alerts: ins.filter((i) => i.stock < i.minStock),
      prices: this.all(
        `SELECT id,ingredient_id AS ingredientId,supplier_id AS supplierId,date,
          cost_units/10000.0 AS unitCost,reference_only AS referenceOnly
         FROM prices p WHERE reference_only=0 OR NOT EXISTS (
           SELECT 1 FROM prices applied WHERE applied.reference_only=0 AND applied.id NOT LIKE 'PH-%'
             AND applied.ingredient_id=p.ingredient_id AND applied.supplier_id=p.supplier_id AND applied.cost_units=p.cost_units
         ) ORDER BY date DESC`,
      ).map((p) => ({ ...p, note: priceNotes.get(p.id) ?? "" })),
      wastes: this.all(
        "SELECT w.id,w.ingredient_id AS ingredientId,i.name,i.unit,w.quantity,w.reason,w.date,w.historical,w.cost_units/10000.0 AS cost FROM wastes w JOIN ingredients i ON i.id=w.ingredient_id ORDER BY w.date DESC",
      ).map((w) => ({ ...w, reason: (w.historical && wasteReasons.get(w.id)) || w.reason })),
      movements: this.all(
        "SELECT m.id,m.ingredient_id AS ingredientId,i.name,i.unit,m.quantity,m.type,m.reference,m.created_at AS createdAt FROM movements m JOIN ingredients i ON i.id=m.ingredient_id ORDER BY m.id DESC LIMIT 500",
      ),
      purchases: this.all("SELECT * FROM purchases ORDER BY id DESC").map(
        (p) => ({
          id: p.id,
          items: JSON.parse(p.items),
          reason: p.reason,
          status: p.status,
          createdAt: p.created_at,
          receivedAt: p.received_at,
          sourceId: p.source_id,
        }),
      ),
      recommendations: this.all(
        "SELECT * FROM recommendations ORDER BY id DESC",
      ).map((r) => {
        const data = JSON.parse(r.data);
        return {
          id: r.id, data, status: r.status, createdAt: r.created_at,
          businessDay: data.businessDay ?? now(new Date(r.created_at)).slice(0, 10),
          reviewNote: r.review_note,
        };
      }),
      audit: this.all("SELECT * FROM audit ORDER BY id DESC LIMIT 100"),
      summary: {
        sales: Math.round(sales * 100) / 100,
        cost: Math.round(cost * 100) / 100,
        profit: Math.round((sales - cost) * 100) / 100,
        margin: sales ? ((sales - cost) / sales) * 100 : 0,
        collected: live.filter((o) => o.paid).reduce((s, o) => s + o.total, 0),
        active: live.filter((o) => o.status !== "Entregado").length,
        orders: live.length,
      },
    };
  }
  close() {
    this.db.close();
  }
}
export const createStore = (filename = ":memory:") => new Store(filename);
