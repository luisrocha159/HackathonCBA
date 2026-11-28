import assert from "node:assert/strict";
import { expect } from "playwright/test";
import { verifyCopilotPreview } from "./test-copilot-preview.mjs";

export async function actionConfirmation(page, module, message) {
  await expect(page.getByTestId("ai-action-confirmation")).toHaveCount(1);
  const confirmation = page.getByTestId("ai-card-" + module).getByTestId("ai-action-confirmation");
  await expect(confirmation).toHaveAttribute("role", "status");
  await expect(confirmation.getByText(message, { exact: true })).toBeVisible();
  return confirmation;
}

export async function followConfirmation(page, confirmation, label, hash) {
  const link = confirmation.getByRole("link", { name: label, exact: true });
  await expect(link).toHaveAttribute("href", hash);
  await link.click();
  await expect(page).toHaveURL((url) => url.hash === hash);
}

export const purchaseCard = (page, id) => page.locator(".inventory-purchase").filter({
  has: page.getByRole("heading", { name: "Orden #" + id, exact: true }),
});

async function openPlan(page) {
  await page.locator('.rail a[data-nav="intelligence"]').click();
  await expect(page.getByTestId("plan-day")).toBeVisible();
}

async function receivePurchase(admin, purchaseId, readState) {
  const before = await readState();
  const purchase = before.purchases.find((row) => row.id === purchaseId);
  assert.equal(purchase.status, "Pendiente");
  assert.ok(purchase.items.length > 0);
  await admin.goto(new URL("#inventory/purchases", admin.url()).href);
  const card = purchaseCard(admin, purchaseId);
  await card.getByRole("button", { name: "Recibir", exact: true }).click();
  const dialog = admin.getByRole("dialog", { name: "Orden #" + purchaseId });
  await dialog.getByRole("button", { name: "Confirmar recepción", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card.locator('[aria-current="step"]')).toHaveText("Recibida");
  const after = await readState();
  assert.equal(after.purchases.find((row) => row.id === purchaseId).status, "Recibida");
  for (const { ingredientId, quantity } of purchase.items) {
    const initial = before.ingredients.find((row) => row.id === ingredientId);
    const received = after.ingredients.find((row) => row.id === ingredientId);
    assert.equal(received.stock, initial.stock + quantity, ingredientId);
    const movements = after.movements.filter((row) =>
      row.type === "compra" && row.reference === "OC-" + purchaseId && row.ingredientId === ingredientId,
    );
    assert.deepEqual(movements.map((row) => row.quantity), [quantity]);
  }
  return purchase.items.length;
}

export async function verifyPlan({ admin, cash, readState, capture, purchaseId }) {
  const heading = admin.getByTestId("plan-day");
  await expect(heading).toBeVisible();
  for (const m of ["demand", "purchases", "prices", "anomalies"]) {
    const card = admin.getByTestId("ai-card-" + m);
    await expect(card).toBeVisible();
    await expect(card.getByTestId("ai-usual-rule")).toBeVisible();
  }
  await expect(admin.getByTestId("ai-tab-comparison")).toHaveCount(0);
  await expect(admin.getByTestId("ai-tab-usage")).toHaveCount(0);
  const demandCard = admin.getByTestId("ai-card-demand");
  await expect(demandCard).toContainText(
    "Jornada anterior incompleta en los datos oficiales",
  );
  await admin.getByTestId("ai-tab-assumptions").click();
  await admin.getByTestId("ai-assumption-base.PROD-01").click();
  const simulation = admin.getByRole("dialog");
  await simulation.getByTestId("ai-assumption-value").fill("20");
  await expect(simulation.getByRole("table")).toBeVisible();
  await admin.keyboard.press("Escape");
  await admin.getByTestId("ai-tab-plan").click();
  const preview = await verifyCopilotPreview(
    admin,
    () => capture(admin, "recorrido-chefcito", admin.getByTestId("copilot")),
    await readState(),
  );
  const before = await readState();
  assert.equal(before.summary.sales, 504);
  const priceText = await admin.getByTestId("ai-headline-prices").innerText();
  const newPrice = Number(priceText.match(/([\d.]+),\d+/)?.[1]);
  assert.equal(newPrice, 30);
  const cap = admin.getByTestId("ai-price-cap");
  await expect(cap).toContainText("Bs 48,00");
  await admin.getByTestId("ai-tab-impact").click();
  await expect(admin.getByTestId("ai-impact-total")).toBeVisible();
  await admin.getByText("Ver cómo se estima el impacto", { exact: true }).click();
  await expect(admin.getByTestId("ai-impact-inventory")).toContainText("7,84");
  await expect(admin.getByTestId("ai-impact-pilot")).toBeVisible();
  const sensitivity = admin.getByRole("region", {
    name: "Sensibilidad del total",
    exact: true,
  });
  const capTrial = sensitivity.getByRole("row", {
    name: /Alza máxima por decisión/,
  });
  await expect(capTrial.locator("small")).toHaveText([
    "Valor · Bs 1,50",
    "Valor · Bs 2,50",
  ]);
  const elasticity = sensitivity.getByRole("row", {
    name: /Elasticidad central/,
  });
  await expect(elasticity.locator("small")).toHaveText([
    "Valor · -1,01 elasticidad",
    "Valor · -1,69 elasticidad",
  ]);
  await capture(admin, "sensibilidad", sensitivity.locator(".."));
  await admin.getByTestId("ai-tab-plan").click();
  await admin.getByTestId("ai-approve-prices").click();
  async function confirm(reason) {
    const d = admin.getByRole("dialog");
    await d.locator('[name="reason"]').fill(reason);
    await d.locator("[type=submit]").click();
    await expect(d).toHaveCount(0);
  }
  await confirm("Se revisaron costo, demanda y sensibilidad.");
  const priceConfirmation = await actionConfirmation(admin, "prices", "Nuevo precio vigente desde el próximo pedido");
  await capture(admin, "confirmacion-precio", priceConfirmation);
  await expect
    .poll(async () => (await readState()).products[0].price)
    .toBe(newPrice);
  await followConfirmation(admin, priceConfirmation, "Ver costos y márgenes", "#costs");
  await expect(admin.getByTestId("cost-PROD-01")).toContainText("Bs " + newPrice + ",00");
  await openPlan(admin);

  await admin.getByTestId("ai-register-count").click();
  const count = admin.getByRole("dialog");
  await count.locator('[name="ingredientId"]').selectOption("INS-01");
  await count.locator('[name="quantity"]').fill("300");
  await count.locator("[type=submit]").click();
  await expect(count).toHaveCount(0);
  const countConfirmation = await actionConfirmation(admin, "anomalies", "Diferencia registrada");
  await capture(admin, "confirmacion-conteo", countConfirmation);
  const counted = await readState();
  assert.equal(counted.ingredients[0].stock, 440);
  assert.equal(counted.counts[0].difference, -140);
  assert.equal(counted.counts[0].status, "Pendiente");
  await followConfirmation(admin, countConfirmation, "Ver movimientos", "#inventory/moves");
  const countTable = admin.getByRole("region", { name: "Conteos físicos", exact: true }).getByRole("table");
  const countRow = countTable.getByRole("row").filter({ hasText: /Carne de res/ });
  await expect(countRow.getByRole("cell")).toHaveText([
    "440 g", "300 g", "−140 g", "Pendiente", /.+/,
  ]);
  await openPlan(admin);
  await admin.getByTestId("ai-approve-anomalies").click();
  await confirm("Conteo físico comprobado otra vez.");
  await expect
    .poll(async () => (await readState()).ingredients[0].stock)
    .toBe(300);
  const adjusted = await readState();
  assert.equal(adjusted.counts[0].status, "Aprobada");
  assert.deepEqual(adjusted.movements.filter((movement) => movement.type === "ajuste")
    .map(({ ingredientId, quantity }) => [ingredientId, quantity]), [["INS-01", -140]]);
  await admin.goto(new URL("#inventory/moves", admin.url()).href);
  await expect(admin.locator(".inventory-timeline-entry").filter({ hasText: "Ajuste por conteo" }))
    .toContainText("−140 g");
  await openPlan(admin);

  const demandReason = "Cantidades de preparación revisadas para la próxima jornada.";
  await admin.getByTestId("ai-approve-demand").click();
  await confirm(demandReason);
  const demandConfirmation = await actionConfirmation(admin, "demand", "Plan de preparación aprobado para la próxima jornada");
  await capture(admin, "confirmacion-demanda", demandConfirmation);
  const planned = await readState();
  const demand = planned.recommendations.find((entry) => entry.type === "demanda");
  assert.equal(demand.status, "Aprobada");
  assert.equal(demand.businessDay, before.businessDay);
  assert.equal(demand.reviewNote, demandReason);
  assert.equal(demand.data.analysis.model, "Gamma–Poisson");
  assert.ok(demand.data.analysis.products.find((product) => product.id === "PROD-01").next.mean > 0);

  await admin.getByRole("button", { name: "EN", exact: true }).click();
  await expect(
    admin.getByRole("heading", { name: "Daily plan", exact: true }),
  ).toBeVisible();
  await expect(admin.getByTestId("copilot-mode")).toHaveText(
    "Quick answer calculated on this device",
  );
  await expect(admin.getByTestId("copilot-summary")).toContainText(
    "Shift sales",
  );
  await admin.getByRole("button", { name: "ES", exact: true }).click();
  await expect(admin.getByTestId("copilot-summary")).toContainText(
    "La jornada",
  );
  await expect(cash.getByTestId("cash")).toBeVisible();
  const classic = cash.getByTestId("add-PROD-01");
  await expect(classic.locator("xpath=ancestor::article")).toContainText("Bs " + newPrice + ",00");
  await classic.click();
  await expect(cash.getByTestId("cart-total")).toContainText(
    "Bs " + newPrice + ",00",
  );
  await cash.getByTestId("confirm-order").click();
  await expect
    .poll(async () => (await readState()).summary.sales)
    .toBe(504 + newPrice);
  const final = await readState();
  assert.equal(final.orders.find((o) => o.id === 104).items[0].price, newPrice);
  assert.equal(
    final.orders
      .find((o) => o.id === 101)
      .items.find((i) => i.productId === "PROD-01").price,
    28,
  );
  const receivedLines = await receivePurchase(admin, purchaseId, readState);
  return {
    vista_previa_copiloto: preview,
    precio_aprobado: newPrice,
    precio_historico: 28,
    conteo_fisico: 300,
    ajuste_aprobado: -140,
    demanda_aprobada: demand.id,
    orden_compra_recibida: purchaseId,
    insumos_recibidos: receivedLines,
    idiomas: ["es", "en"],
  };
}
