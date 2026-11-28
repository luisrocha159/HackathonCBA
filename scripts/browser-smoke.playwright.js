// Guion para ejecutar con Playwright MCP browser_run_code_unsafe (filename).
// Restaura únicamente la instancia demo de http://127.0.0.1:3000.
async (page) => {
  const base = "http://127.0.0.1:3000";
  const check = (value, message) => {
    if (!value) throw new Error(message);
  };
  const login = async (p, role, pin) => {
    await p.goto(base);
    if (await p.locator('[data-action="logout"]').count())
      await p.locator('[data-action="logout"]').click();
    await p.locator(`[data-role="${role}"]`).click();
    await p.locator('input[name="pin"]').fill(pin);
    await p.locator('button[type="submit"]').click();
    await p.locator(".workspace").waitFor();
  };
  const reset = async () => {
    await page.goto(base + "/#demo");
    await page.locator('[data-action="reset"]').click();
    await page.locator("dialog input").fill("RESTAURAR");
    await page.locator('dialog button[type="submit"]').click();
    await page.locator("dialog").waitFor({ state: "hidden" });
  };
  const state = () =>
    page.evaluate(async () => await (await fetch("/api/state")).json());
  await login(page, "admin", "1234");
  await reset();
  await page.locator('[data-action="demo-price"]').click();
  await page.locator('[data-action="demo-orders"]').click();
  await page.locator('[data-action="demo-orders"][disabled]').waitFor();
  let snapshot = await state();
  const stock = (id) => snapshot.ingredients.find((i) => i.id === id).stock;
  check(
    stock("INS-01") === 440 &&
      stock("INS-11") === 500 &&
      stock("INS-13") === 92,
    "Stock oficial incorrecto",
  );
  check(snapshot.summary.sales === 504, "Ventas oficiales incorrectas");
  check(
    snapshot.products
      .slice(0, 3)
      .map((p) => p.cost)
      .join(",") === "12.52,17,10.43",
    "Costos incorrectos",
  );
  const browser = page.context().browser(),
    contexts = [];
  const staff = async (role, pin) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    contexts.push(context);
    const p = await context.newPage();
    await login(p, role, pin);
    return p;
  };
  try {
    const cook = await staff("cocina", "2222"),
      bar = await staff("barra", "3333"),
      cash = await staff("caja", "1111");
    check(
      (await cook.locator(".ticket").count()) === 3,
      "Cocina no recibió 3 comandas",
    );
    check(
      (await bar.locator(".ticket").count()) === 3,
      "Barra no recibió 3 comandas",
    );
    check(
      !(await cook.locator('a[href="#inventario"]').count()),
      "Cocina muestra módulo admin",
    );
    for (const p of [cook, bar]) {
      let safety = 0;
      while (await p.locator('[data-action="ticket-next"]').count()) {
        check(safety++ < 10, "Bucle de estados");
        const button = p.locator('[data-action="ticket-next"]').first();
        const id = await button.getAttribute("data-id"),
          next = await button.getAttribute("data-status");
        await button.click();
        await p.waitForFunction(
          ({ id, next }) =>
            !document.querySelector(
              `[data-id="${id}"][data-action="ticket-next"][data-status="${next}"]`,
            ),
          { id, next },
        );
      }
    }
    for (const id of [101, 102, 103]) {
      await cash.locator(`[data-action="pay"][data-id="${id}"]`).click();
      await cash.locator("dialog select").selectOption("qr");
      await cash.locator('dialog button[type="submit"]').click();
      await cash.locator(`[data-action="deliver"][data-id="${id}"]`).click();
      await cash.waitForFunction(
        (id) =>
          !document.querySelector(`[data-action="deliver"][data-id="${id}"]`),
        id,
      );
    }
    snapshot = await state();
    check(
      snapshot.summary.collected === 504 && snapshot.summary.active === 0,
      "Cobro o entrega no completado",
    );
    await page.goto(base + "/#dashboard");
    await page.locator('[data-action="close-day"]').click();
    await page.locator('dialog button[type="submit"]').click();
    await page.locator("dialog").waitFor({ state: "hidden" });
    snapshot = await state();
    check(
      snapshot.businessDay === "2026-11-29" && snapshot.summary.sales === 0,
      "Cierre de jornada falló",
    );
    const f = await page.evaluate(
      async () => await (await fetch("/api/forecast")).json(),
    );
    check(f.days === 2, "El modelo no aprendió del cierre");
    await reset();
    await cash.goto(base + "/#nuevo");
    await cash.locator('[data-action="cart-add"][data-id="PROD-01"]').click();
    const oldKey = await cash.evaluate(
      () => JSON.parse(sessionStorage.getItem("valle-draft")).orderKey,
    );
    let failNext = false;
    await cash.route("**/api/state", async (route) => {
      if (failNext) {
        failNext = false;
        await route.abort("failed");
      } else await route.continue();
    });
    await cash.route("**/api/orders", async (route) => {
      const response = await route.fetch();
      failNext = true;
      await route.fulfill({ response });
    });
    await cash.locator('[data-action="confirm-order"]').click();
    await cash.waitForURL("**/#pedidos");
    const draft = await cash.evaluate(() =>
      JSON.parse(sessionStorage.getItem("valle-draft")),
    );
    check(
      Object.keys(draft.cart).length === 0 && draft.orderKey !== oldKey,
      "El fallo de refresh dejó carrito/key bloqueados",
    );
    await cash.unroute("**/api/orders");
    await cash.unroute("**/api/state");
    await cash.goto(base + "/#nuevo");
    await cash.locator('[data-action="cart-add"][data-id="PROD-01"]').click();
    await cash.locator('[data-action="confirm-order"]').click();
    await cash.waitForURL("**/#pedidos");
    snapshot = await state();
    check(
      snapshot.orders.filter((o) => !o.historical).length === 2,
      "No pudo crear segundo pedido tras desconexión",
    );
    await page.goto(base + "/#inventario");
    await page.locator('[data-action="waste"]').first().click();
    await page.locator('dialog input[name="quantity"]').fill("10");
    await page
      .locator("dialog textarea")
      .fill("Recorte de prueba de navegador");
    await page.locator('dialog button[type="submit"]').click();
    await page.locator("dialog").waitFor({ state: "hidden" });
    await page.goto(base + "/#inteligencia");
    await page.locator('.page-heading [data-action="recommend"]').click();
    await page.locator('dialog button[type="submit"]').click();
    await page
      .locator('[data-action="review"][data-decision="Aprobada"]')
      .waitFor();
    await page
      .locator('[data-action="review"][data-decision="Aprobada"]')
      .click();
    await page
      .locator("dialog textarea")
      .fill("Revisión de cantidades y presupuesto en prueba");
    await page.locator('dialog button[type="submit"]').click();
    await page.locator("dialog").waitFor({ state: "hidden" });
    snapshot = await state();
    const before = snapshot.ingredients[0].stock;
    check(snapshot.purchases.length === 1, "No se creó compra");
    await page.goto(base + "/#compras");
    await page.locator('[data-action="receive"]').click();
    await page.locator('dialog button[type="submit"]').click();
    await page.locator("dialog").waitFor({ state: "hidden" });
    snapshot = await state();
    check(
      snapshot.ingredients[0].stock > before,
      "Recepción no incrementó existencias",
    );
    await reset();
    await page.goto(base + "/#dashboard");
    return {
      ok: true,
      flows: [
        "escenario oficial",
        "perfiles separados",
        "preparación por área",
        "cobro QR registrado",
        "entrega",
        "cierre de jornada y aprendizaje",
        "POST exitoso con refresh interrumpido",
        "segundo pedido tras reconexión",
        "merma",
        "recomendación y aprobación",
        "recepción",
      ],
      final: "Escenario inicial restaurado",
    };
  } finally {
    for (const context of contexts) await context.close();
  }
}
