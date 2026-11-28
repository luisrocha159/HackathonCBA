import { expect } from "playwright/test";
import {
  localPlan,
  renderFacts,
} from "../supabase/functions/copiloto/contract.ts";

// Ejecutar en el Plan en español después de registrar los pedidos desde Caja.
export async function verifyCopilotPreview(page, capture, snapshot) {
  const panel = page.getByTestId("copilot");
  const mode = panel.getByTestId("copilot-mode");
  const summary = panel.getByTestId("copilot-summary");
  const ask = panel.getByTestId("copilot-ask");
  const input = panel.getByTestId("copilot-question");
  const endpoint = "**/functions/v1/copiloto";
  const stateEndpoint = "**/rpc/obtener_estado";
  const pinState = (request) => request.fulfill({ json: snapshot });
  let route;
  let intercepted = 0;
  const previews = [];
  async function intercept(request) {
    intercepted++;
    route = request;
  }
  await page.route(endpoint, intercept);
  async function submit(question) {
    route = undefined;
    await input.fill(question);
    const start = performance.now();
    await ask.click();
    const immediateSummary = await summary.innerText();
    previews.push(Math.round(performance.now() - start));
    await expect(ask).toBeDisabled();
    await expect.poll(() => Boolean(route)).toBe(true);
    const { version, lang, facts } = route.request().postDataJSON();
    expect(version).toBe(snapshot.version);
    const expected = renderFacts(
      localPlan(lang, question, facts).summary,
      facts,
      lang,
    );
    expect(immediateSummary).toBe(expected);
    await expect(mode).toHaveText(
      "Respuesta rápida calculada en este dispositivo",
    );
    return { expected, facts };
  }
  const verified = (summary) => ({
    mode: "llm",
    reason: "verified",
    model: "z-ai/glm-5.3-flash",
    plan: {
      summary,
      recommendations: [],
    },
  });
  const first = "¿Cuál fue el total de los pedidos #101, #102 y #103?";
  const second = "¿Cuánto sumó el pedido #102?";
  const browserTimeout = 22_000;
  // El sondeo de la jornada continúa mientras medimos el plazo del navegador.
  await page.route(stateEndpoint, pinState);
  await page.clock.install();
  try {
    await page.reload();
    await expect(panel).toBeVisible();
    const { facts } = await submit(first);
    const totals = [
      [101, "208,00"],
      [102, "216,00"],
      [103, "80,00"],
    ];
    for (const [id] of totals) await expect(summary).toContainText(`#${id}`);
    const good = verified(totals.map(([id]) => {
      const fact = facts.find((item) => item.key === `PED-${id}.total`);
      expect(fact, `Total de #${id} en los hechos del copiloto`).toBeDefined();
      return `El total confirmado del pedido #${id} es [[${fact.id}]].`;
    }).join(" "));
    await route.fulfill({ json: good });
    await expect(mode).toContainText("Cifras verificadas");
    for (const [id, total] of totals) {
      await expect(summary).toContainText(`El total confirmado del pedido #${id} es Bs ${total}.`);
    }
    await expect(panel.locator("details")).toHaveCount(0);
    await capture();

    const { expected } = await submit(second);
    await expect(summary).toContainText("216,00");
    await route.fulfill({
      json: { ...good, mode: "local", reason: "credits" },
    });
    await expect(panel.getByRole("status")).toContainText("faltan créditos");
    await expect(summary).toHaveText(expected);

    await submit(second);
    await route.fulfill({ json: verified("El total confirmado es [[H99999]].") });
    await expect(panel.getByRole("status")).toContainText(
      "referencia inexistente",
    );
    await expect(mode).toHaveText(
      "Respuesta rápida calculada en este dispositivo",
    );
    await expect(summary).toHaveText(expected);

    await submit(first);
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(mode).toHaveText("Quick answer calculated on this device");
    await page.getByRole("button", { name: "ES", exact: true }).click();
    const stale = route;
    const next = await submit(second);
    await stale.fulfill({ json: good });
    await route.fulfill({
      json: { ...good, mode: "local", reason: "timeout" },
    });
    await expect(panel.getByRole("status")).toContainText("tiempo de espera");
    await expect(summary).toHaveText(next.expected);
    await expect(mode).toHaveText(
      "Respuesta rápida calculada en este dispositivo",
    );
    await page.clock.pauseAt(Date.now() + 1_000);
    await submit(second);
    await page.clock.runFor(browserTimeout - 1);
    await expect(ask).toBeDisabled();
    await page.clock.runFor(1);
    await expect(ask).toBeEnabled();
    await expect(panel.getByRole("status")).toContainText("tiempo de espera");
    await expect(summary).toHaveText(expected);
    await route.fulfill({ json: good });
    expect(intercepted).toBe(6);
    return {
      consultas_interceptadas: intercepted,
      previa_local_max_ms: Math.max(...previews),
      llamadas_al_proveedor: 0,
      espera_navegador_ms: browserTimeout,
      reloj_simulado: true,
    };
  } finally {
    await page.clock.setSystemTime(Date.now());
    await page.clock.resume();
    await page.unroute(stateEndpoint, pinState);
    await page.unroute(endpoint, intercept);
  }
}
