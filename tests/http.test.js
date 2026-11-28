import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore } from "../server/store.js";
import { createApp } from "../server/http.js";

async function setup(t, dist) {
  const store = createStore(),
    server = createApp({ store, dist });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise((r) => server.close(r));
    store.close();
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  async function request(path, body, cookie, method = "POST") {
    const r = await fetch(url + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers.get("set-cookie")?.split(";")[0],
    };
  }
  async function login(role, pin) {
    return (await request("/api/login", { role, pin })).cookie;
  }
  return { store, url, request, login };
}
test("sesión, PIN y permisos se aplican en servidor", async (t) => {
  const { request, login } = await setup(t);
  assert.equal(
    (await request("/api/state", undefined, null, "GET")).status,
    401,
  );
  assert.equal(
    (await request("/api/login", { role: "admin", pin: "incorrecto" })).status,
    401,
  );
  assert.equal(
    (await request("/api/login", { role: "__proto__", pin: "1234" })).status,
    401,
  );
  const caja = await login("caja", "1111");
  assert.ok(caja);
  assert.equal((await request("/api/demo/price", {}, caja)).status, 403);
  assert.equal((await request("/api/reference", undefined, caja, "GET")).status, 403);
  const admin = await login("admin", "1234");
  const reference = await request("/api/reference", undefined, admin, "GET");
  assert.equal(reference.status, 200);
  assert.deepEqual(reference.data.map(table => table.rows.length), [5, 30, 13, 10, 13, 12, 6]);
  const state = await request("/api/state", undefined, caja, "GET");
  assert.equal(state.status, 200);
  assert.equal(state.data.audit.length, 0);
  assert.equal(state.data.ingredients.length, 0);
  assert.equal(state.data.products[0].cost, undefined);
});
test("cocina no avanza barra; servidor enruta área y rechaza transiciones inválidas", async (t) => {
  const { request, login } = await setup(t),
    admin = await login("admin", "1234");
  assert.equal((await request("/api/demo/orders", {}, admin)).status, 200);
  const state = (await request("/api/state", undefined, admin, "GET")).data;
  const barra = state.tickets.find((x) => x.area === "Barra"),
    cocina = await login("cocina", "2222");
  assert.equal(
    (
      await request(
        `/api/tickets/${barra.id}`,
        { status: "En preparación" },
        cocina,
      )
    ).status,
    403,
  );
});
test("concurrencia HTTP conserva stock y reintento no duplica pedido", async (t) => {
  const { request, login, store } = await setup(t),
    cookie = await login("caja", "1111");
  const payload = (key) => ({
    mode: "mesa",
    table: 3,
    items: [{ productId: "PROD-01", quantity: 10 }],
    key,
  });
  const responses = await Promise.all([
    request("/api/orders", payload("concurrent-a"), cookie),
    request("/api/orders", payload("concurrent-b"), cookie),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
  assert.equal(store.state().ingredients[0].stock, 1100);
  const successful = responses.findIndex((r) => r.status === 200);
  const again = await request(
    "/api/orders",
    payload(successful === 0 ? "concurrent-a" : "concurrent-b"),
    cookie,
  );
  assert.equal(again.status, 200);
  assert.equal(store.state().ingredients[0].stock, 1100);
});
test("protección origen y recursos privados", async (t) => {
  const { url, login } = await setup(t),
    cookie = await login("admin", "1234");
  const r = await fetch(url + "/api/demo/reset", {
    method: "POST",
    headers: {
      cookie,
      Origin: "https://malicioso.example",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(r.status, 403);
  assert.equal((await fetch(url + "/server/store.js")).status, 404);
});
test("sirve interfaz y módulos estáticos sin exponer archivos del servidor", async (t) => {
  const dist = await mkdtemp(join(tmpdir(), "el-valle-build-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const { url } = await setup(t, dist);
  const missing = await fetch(url + "/");
  assert.equal(missing.status, 503);
  assert.match(await missing.text(), /npm run build/);
  await mkdir(join(dist, "assets"));
  const files = [
    ["index.html", '<html><script src="/assets/index-hash.js"></script></html>', "text/html"],
    ["assets/index-hash.js", 'console.log("El Valle")', "text/javascript"],
    ["assets/index-hash.css", "body {color: green}", "text/css"],
    ["assets/local.woff2", "fuente empaquetada", "font/woff2"],
  ];
  for (const [name, contents, type] of files) {
    await writeFile(join(dist, name), contents);
    const r = await fetch(url + (name === "index.html" ? "/" : "/" + name));
    assert.equal(r.status, 200, name);
    assert.equal(r.headers.get("content-type").split(";")[0], type);
    assert.equal(await r.text(), contents);
  }
  for (const file of ["/presentation.html", "/reference.html", "/presentation.css",
    "/reference.js", "/styles.css", "/ui.js", "/assets/plate.svg", "/assets/brand.svg"]) {
    const r = await fetch(url + file);
    assert.equal(r.status, 200, file);
    assert.ok((await r.text()).length > 100, file);
  }
  assert.equal((await fetch(url + "/app.js")).status, 404);
});
test("mutaciones respetan confidencialidad de costos y área de preparación", async (t) => {
  const { request, login } = await setup(t),
    cash = await login("caja", "1111");
  const created = await request(
    "/api/orders",
    {
      key: "private-mutation",
      mode: "mesa",
      table: 1,
      items: [
        { productId: "PROD-01", quantity: 1 },
        { productId: "PROD-04", quantity: 1 },
      ],
    },
    cash,
  );
  assert.equal(created.status, 200);
  assert.equal(created.data.cost, undefined);
  assert.equal(created.data.consumption, undefined);
  assert.equal(created.data.items[0].costUnits, undefined);
  const cook = await login("cocina", "2222"),
    state = (await request("/api/state", undefined, cook, "GET")).data;
  const advanced = await request(
    `/api/tickets/${state.tickets[0].id}`,
    { status: "En preparación" },
    cook,
  );
  assert.equal(advanced.status, 200);
  assert.equal(advanced.data.cost, undefined);
  assert.ok(advanced.data.items.every((i) => i.area === "Cocina"));
});

test("SSE exige sesión, sincroniza versiones entre puestos y cierra al salir", { timeout: 8000 }, async (t) => {
  const { url, request, login } = await setup(t);
  assert.equal((await fetch(url + "/api/events")).status, 401);
  const admin = await login("admin", "1234");
  const cook = await login("cocina", "2222");

  async function connect(cookie, lastId) {
    const controller = new AbortController();
    const response = await fetch(url + "/api/events", {
      headers: { cookie, ...(lastId === undefined ? {} : { "Last-Event-ID": String(lastId) }) },
      signal: controller.signal,
    });
    assert.match(response.headers.get("content-type"), /^text\/event-stream/);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    return {
      close: () => controller.abort(),
      async nextVersion() {
        while (true) {
          const boundary = buffer.indexOf("\n\n");
          if (boundary < 0) {
            const chunk = await reader.read();
            if (chunk.done) return undefined;
            buffer += chunk.value;
            continue;
          }
          const event = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (!event.includes("event: change")) continue;
          const id = Number(/^id: (\d+)$/m.exec(event)[1]);
          assert.deepEqual(JSON.parse(/^data: (.+)$/m.exec(event)[1]), { version: id });
          return id;
        }
      },
    };
  }

  const stream = await connect(cook);
  let resumed;
  try {
    const initial = await stream.nextVersion();
    assert.equal((await request("/api/demo/price", {}, cook)).status, 403);
    const failed = await request("/api/prices", { ingredientId: "INS-01", unitCost: -1, supplierId: "PROV-01" }, admin);
    assert.equal(failed.status, 400);
    assert.equal((await request("/api/demo/orders", {}, admin)).status, 200);
    const updated = await stream.nextVersion();
    assert.equal(updated, initial + 1);
    const state = (await request("/api/state", undefined, cook, "GET")).data;
    assert.equal(state.version, updated);
    assert.equal(state.tickets.length, 3);
    assert.ok(state.tickets.every((ticket) => ticket.area === "Cocina" && ticket.receivedAt));
    assert.deepEqual(state.ingredients, []);
    stream.close();
    await request("/api/demo/reset", { confirm: "RESTAURAR" }, admin);
    resumed = await connect(cook, updated);
    assert.equal(await resumed.nextVersion(), updated + 1);
    await request("/api/logout", {}, cook);
    assert.equal(await resumed.nextVersion(), undefined);
  } finally {
    stream.close();
    resumed?.close();
  }
});
