import { expect } from "playwright/test";
import {
  localPlan,
  renderFacts,
} from "../supabase/functions/copiloto/contract.ts";

// Ejecutar en el Plan en español con los pedidos oficiales 101 y 102 cargados.
export async function verifyCopilotPreview(page) {
  const panel = page.getByTestId("copilot");
  const mode = panel.getByTestId("copilot-mode");
  const summary = panel.getByTestId("copilot-summary");
  const ask = panel.getByTestId("copilot-ask");
  const input = panel.getByTestId("copilot-question");
  const endpoint = "**/functions/v1/copiloto";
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
    const { lang, facts } = route.request().postDataJSON();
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
  const verified = (fact) => ({
    mode: "llm",
    reason: "verified",
    model: "z-ai/glm-5.3-flash",
    plan: {
      summary: "El total confirmado del pedido es [[" + fact + "]].",
      recommendations: [],
    },
  });
  const first = "¿Cuánto sumó el pedido #101 de la mesa 3?";
  const second = "¿Cuánto sumó el pedido #102?";
  try {
    const { facts } = await submit(first);
    const good = verified(facts.find((f) => f.key === "PED-101.total").id);
    await route.fulfill({ json: good });
    await expect(mode).toContainText("Cifras verificadas");
    await expect(summary).toContainText("El total confirmado");
    await expect(panel.locator("details")).toHaveCount(0);

    const { expected } = await submit(second);
    await expect(summary).toContainText("216,00");
    await route.fulfill({
      json: { ...good, mode: "local", reason: "credits" },
    });
    await expect(panel.getByRole("status")).toContainText("faltan créditos");
    await expect(summary).toHaveText(expected);

    await submit(second);
    await route.fulfill({ json: verified("H99999") });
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
    const start = performance.now();
    await submit(second);
    await expect(ask).toBeEnabled({ timeout: 24_000 });
    await expect(panel.getByRole("status")).toContainText("tiempo de espera");
    await expect(summary).toHaveText(expected);
    const elapsed = Math.round(performance.now() - start);
    expect(elapsed).toBeGreaterThanOrEqual(22_000);
    await route.fulfill({ json: good });
    expect(intercepted).toBe(6);
    return {
      consultas_interceptadas: intercepted,
      previa_local_max_ms: Math.max(...previews),
      llamadas_al_proveedor: 0,
      espera_navegador_ms: elapsed,
    };
  } finally {
    await page.unroute(endpoint, intercept);
  }
}
