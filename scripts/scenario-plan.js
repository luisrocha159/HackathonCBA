import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { expect } from "playwright/test";
import { verifyCopilotPreview } from "./test-copilot-preview.mjs";
export async function verifyPlan({ admin, cash, readState, capture }) {
  const heading = admin.getByTestId("plan-day");
  await expect(heading).toBeVisible();
  for (const m of ["demand", "purchases", "prices", "anomalies"])
    await expect(admin.getByTestId("ai-card-" + m)).toBeVisible();
  const evidence = JSON.parse(
    await readFile(
      new URL("../docs/evidence/evaluacion-ia.json", import.meta.url),
      "utf8",
    ),
  );
  const demandCard = admin.getByTestId("ai-card-demand");
  await expect(demandCard).toContainText(
    "Jornada anterior incompleta en los datos oficiales",
  );
  await demandCard.getByRole("button", { name: "IA vs tradicional" }).click();
  const report = admin
    .getByRole("region", { name: "IA vs tradicional", exact: true })
    .getByRole("table");
  await expect(report.locator("tbody tr")).toHaveCount(evidence.rows.length);
  const displayed = (value, unit) => {
    if (value === null) return "—";
    const decimal = new Intl.NumberFormat("es-BO", {
      useGrouping: true,
      minimumFractionDigits: unit === "Bs" ? 2 : 0,
      maximumFractionDigits: unit === "Bs" ? 2 : 1,
    }).format(value);
    if (unit === "Bs") return "Bs " + decimal;
    const suffix = { unid: "unidades", count: "" }[unit] ?? unit;
    return suffix ? decimal + " " + suffix : decimal;
  };
  for (const [i, row] of evidence.rows.entries()) {
    const entries = report.locator("tbody tr").nth(i).locator("td");
    await expect(entries.nth(2)).toHaveText(displayed(row.cases, "count"));
    await expect(entries.nth(3)).toHaveText(displayed(row.model, row.unit));
    await expect(entries.nth(4)).toHaveText(
      row.traditional === null
        ? "Sin intervalo"
        : displayed(row.traditional, row.unit),
    );
    await expect(entries.nth(5)).toHaveText(
      displayed(row.difference, row.unit === "%" ? "pp" : row.unit),
    );
  }
  await admin.getByTestId("ai-tab-assumptions").click();
  await admin.getByTestId("ai-assumption-base.PROD-01").click();
  const simulation = admin.getByRole("dialog");
  await simulation.getByTestId("ai-assumption-value").fill("20");
  await expect(simulation.getByRole("table")).toBeVisible();
  await admin.keyboard.press("Escape");
  await admin.getByTestId("ai-tab-plan").click();
  const preview = await verifyCopilotPreview(admin, () =>
    capture(admin, "recorrido-chefcito", admin.getByTestId("copilot")),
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
  await admin.getByTestId("ai-tab-usage").click();
  const cost = admin.getByTestId("operating-cost");
  await cost.locator(":scope > details > summary").click();
  await expect(cost.getByRole("table").locator("tbody tr")).toHaveCount(2);
  await admin.getByTestId("ai-tab-plan").click();
  await admin.getByTestId("ai-approve-prices").click();
  async function confirm(reason) {
    const d = admin.getByRole("dialog");
    await d.locator('[name="reason"]').fill(reason);
    await d.locator("[type=submit]").click();
    await expect(d).toHaveCount(0);
  }
  await confirm("Se revisaron costo, demanda y sensibilidad.");
  await expect
    .poll(async () => (await readState()).products[0].price)
    .toBe(newPrice);
  await admin.getByTestId("ai-register-count").click();
  const count = admin.getByRole("dialog");
  await count.locator('[name="ingredientId"]').selectOption("INS-01");
  await count.locator('[name="quantity"]').fill("300");
  await count.locator("[type=submit]").click();
  await expect(count).toHaveCount(0);
  const row = admin.getByTestId("ai-card-anomalies");
  const detail = admin.getByTestId("ai-detail-anomalies");
  if ((await detail.getAttribute("open")) === null)
    await detail.locator("summary").click();
  await expect(row).toContainText("140");
  await row.scrollIntoViewIfNeeded();
  const counted = await readState();
  assert.equal(counted.ingredients[0].stock, 440);
  assert.equal(counted.counts[0].difference, -140);
  await admin.getByTestId("ai-approve-anomalies").click();
  await confirm("Conteo físico comprobado otra vez.");
  await expect
    .poll(async () => (await readState()).ingredients[0].stock)
    .toBe(300);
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
  await cash.getByTestId("add-PROD-01").click();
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
  return {
    vista_previa_copiloto: preview,
    precio_aprobado: newPrice,
    precio_historico: 28,
    conteo_fisico: 300,
    ajuste_aprobado: -140,
    filas_evaluacion: evidence.rows.length,
    idiomas: ["es", "en"],
  };
}
