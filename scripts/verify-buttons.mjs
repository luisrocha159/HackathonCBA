// Ejecutar con el build local y acceso exclusivo a la demo compartida.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";
import { reset, rpc, state, station } from "./test-client.mjs";

const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const roles = {
  admin: ["1234", ["panel", "command", "cash", "kitchen", "bar", "inventory", "costs", "intelligence", "demo"]],
  caja: ["1111", ["cash"]],
  cocina: ["2222", ["kitchen"]],
  barra: ["3333", ["bar"]],
};
const evidence = new URL("../docs/evidence/diseno-final/", import.meta.url);
const output = (name) => fileURLToPath(new URL(name, evidence));
await mkdir(evidence, { recursive: true });

const app = await preview({
  configFile: "web/vite.config.ts",
  preview: { port: 0, host: "127.0.0.1" },
});
const origin = "http://127.0.0.1:" + app.httpServer.address().port;
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const report = { navegador: browser.version(), mediciones: [] };

async function screenshot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: output(name + ".png") });
}

function watch(page) {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
}

async function openPin(page, role, pin) {
  await page.goto(origin);
  await page.locator(`[data-role="${role}"]`).click();
  const dialog = page.getByRole("dialog");
  for (const digit of pin) {
    await dialog.getByRole("button", { name: digit, exact: true }).click();
  }
  return dialog;
}

async function measure(page, role, view) {
  await page.keyboard.press("Tab");
  const measured = await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const white = [255, 255, 255, 1];
    function color(css) {
      const parts = css.match(/[\d.]+/g)?.map(Number) ?? [];
      if (css.startsWith("color(srgb")) {
        return parts.slice(0, 3).map((n) => n * 255).concat(parts[3] ?? 1);
      }
      return parts.length >= 3 ? [...parts.slice(0, 3), parts[3] ?? 1] : [0, 0, 0, 0];
    }
    function over(fg, bg) {
      return fg.slice(0, 3).map((n, i) => n * fg[3] + bg[i] * (1 - fg[3])).concat(1);
    }
    function backdrop(el) {
      return el ? over(color(getComputedStyle(el).backgroundColor), backdrop(el.parentElement)) : white;
    }
    function luminance(rgb) {
      const s = rgb.slice(0, 3).map((c) => c / 255);
      const linear = s.map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    }
    function contrast(a, b) {
      const light = luminance(a), dark = luminance(b);
      return (Math.max(light, dark) + .05) / (Math.min(light, dark) + .05);
    }
    const modal = document.querySelector("dialog:modal,[role=dialog]");
    const buttons = [...document.querySelectorAll("button,a.ui-button")].filter((button) =>
      (!modal || modal.contains(button)) &&
      button.checkVisibility({ visibilityProperty: true }) &&
      !button.closest("[inert]")
    );
    const initial = document.activeElement;
    const failures = [];
    let minHeight = Infinity, minText = Infinity, minIcon = Infinity, minFocus = Infinity, focusable = 0;
    for (const button of buttons) {
      const name = button.getAttribute("aria-label") || button.textContent.trim();
      const height = button.getBoundingClientRect().height;
      const style = getComputedStyle(button);
      const fg = color(style.color);
      const bg = backdrop(button);
      const ratio = contrast(over(fg, bg), bg);
      const iconOnly = !button.textContent.trim();
      const minRatio = iconOnly ? 3 : 4.5;
      minHeight = Math.min(minHeight, height);
      if (iconOnly) minIcon = Math.min(minIcon, ratio);
      else minText = Math.min(minText, ratio);
      if (!name || !button.matches(".ui-button") || height < 44 || ratio < minRatio)
        failures.push({ name, height, contrast: ratio, reason: "nombre, clase, tamaño o contraste" });
      if (button.matches(":disabled")) continue;
      button.focus({ preventScroll: true, focusVisible: true });
      focusable++;
      const adjacent = backdrop(button.parentElement);
      const ring = contrast(over(color(style.outlineColor), adjacent), adjacent);
      minFocus = Math.min(minFocus, ring);
      if (document.activeElement !== button || !button.matches(":focus-visible") ||
          style.outlineStyle === "none" || parseFloat(style.outlineWidth) < 3 || ring < 3) {
        failures.push({ name, outline: style.outlineColor, ring, reason: "foco" });
      }
    }
    if (initial instanceof HTMLElement) initial.focus({ preventScroll: true });
    return { total: buttons.length, focusable, minHeight, minText, minIcon, minFocus, failures };
  });
  assert.equal(measured.failures.length, 0, JSON.stringify({ role, view, viewport: page.viewportSize(), ...measured }));
  assert.ok(measured.total > 0 && measured.focusable > 0);
  report.mediciones.push({ rol: role, vista: view, viewport: page.viewportSize(), ...measured });
}

async function checkDialog(page, role, name, trigger) {
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await measure(page, role, name);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}

async function stateStrip(context) {
  const page = await context.newPage();
  watch(page);
  const dialog = await openPin(page, "admin", "1234");
  const submit = dialog.locator("button[type=submit]");
  await page.mouse.move(0, 0);
  const images = [];
  async function take(name) {
    const box = await submit.boundingBox();
    assert.ok(box, name);
    const clip = { x: Math.floor(box.x) - 8, y: Math.floor(box.y) - 8, width: Math.ceil(box.width) + 16, height: Math.ceil(box.height) + 16 };
    images.push({ name, buffer: await page.screenshot({ clip, animations: "disabled" }) });
  }
  await dialog.locator("[name=pin]").clear();
  await expect(submit).toBeDisabled();
  await take("Deshabilitado");
  await dialog.locator("[name=pin]").fill("1234");
  await page.mouse.move(0, 0);
  await expect(submit).toBeEnabled();
  const base = await submit.evaluate((el) => getComputedStyle(el).backgroundColor);
  await take("Normal");
  await submit.hover();
  await expect.poll(() => submit.evaluate((el) => getComputedStyle(el).transform)).toMatch(/-1\)$/);
  const hover = await submit.evaluate((el) => ({
    bg: getComputedStyle(el).backgroundColor,
    shadow: getComputedStyle(el).boxShadow,
    transform: getComputedStyle(el).transform,
  }));
  assert.notEqual(hover.bg, base);
  assert.notEqual(hover.shadow, "none");
  assert.match(hover.transform, /-1\)$/);
  await take("Cursor encima");
  await page.mouse.down();
  await expect.poll(() => submit.evaluate((el) => getComputedStyle(el).transform)).toMatch(/, 1\)$/);
  await take("Al presionar");
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await page.keyboard.press("Tab");
  await submit.evaluate((el) => el.focus({ focusVisible: true }));
  await expect(submit).toBeFocused();
  assert.equal(await submit.evaluate((el) => getComputedStyle(el).outlineWidth), "3px");
  await take("Foco de teclado");

  let release;
  const paused = new Promise((resolve) => { release = resolve; });
  let postCount = 0;
  await page.route((url) => url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password", async (route) => {
    postCount++;
    await paused;
    await route.continue();
  });
  await submit.press("Enter");
  try {
    await expect(submit).toHaveAttribute("aria-busy", "true");
    await expect(submit).toBeDisabled();
    await expect.poll(() => postCount).toBe(1);
    await expect.poll(() => submit.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe("button-spin");
    await take("Enviando");
    await submit.evaluate((el) => el.click());
    assert.equal(postCount, 1);
  } finally {
    release();
  }
  await page.locator("#work h1").first().waitFor();
  await page.close();
  const { width, height } = await sharp(images[0].buffer).metadata();
  const gap = 14, label = 29;
  const canvasWidth = width * 2 + gap * 3;
  const canvasHeight = (height + label) * 3 + gap * 4;
  const positions = images.map(({ name, buffer }, i) => ({
    name, input: buffer,
    left: gap + (i % 2) * (width + gap),
    top: gap + Math.floor(i / 2) * (height + label + gap),
  }));
  const labels = Buffer.from(`<svg width="${canvasWidth}" height="${canvasHeight}" xmlns="http://www.w3.org/2000/svg">${positions.map(({name,left,top}) => `<text x="${left + 8}" y="${top + height + 18}" font-family="sans-serif" font-size="15" fill="#182e25">${name}</text>`).join("")}</svg>`);
  await sharp({ create: { width: canvasWidth, height: canvasHeight, channels: 3, background: "#f2f2e8" } })
    .composite([...positions.map(({ input, left, top }) => ({ input, left, top })), { input: labels }])
    .png().toFile(output("06-estados-de-boton.png"));
  report.estados = images.map(({ name }) => name);
}

let admin;
try {
  admin = await station("admin");
  await reset(admin);
  await rpc(admin, "aplicar_alza_demo", {});
  await rpc(admin, "cargar_pedidos_demo", { referenceStates: true });
  const official = await state(admin);
  const stock = ["INS-01", "INS-11", "INS-12", "INS-13"].map((id) =>
    official.ingredients.find((row) => row.id === id).stock,
  );
  const margins = official.products.slice(0, 3).map((product) => Number(product.margin.toFixed(1)));
  assert.equal(official.summary.sales, 504);
  assert.equal(official.tickets.length, 6);
  assert.deepEqual(stock, [440, 500, 44, 92]);
  assert.deepEqual(margins, [55.3, 51.4, 52.6]);
  report.escenario = { ventaBs: official.summary.sales, saldos: stock, margenes: margins };
  for (const [role, [pin, views]] of Object.entries(roles)) {
    const context = await browser.newContext({ locale: "es-BO", timezoneId: "America/La_Paz", reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      watch(page);
      const dialog = await openPin(page, role, pin);
      await measure(page, role, "PIN");
      await dialog.locator("button[type=submit]").click();
      await page.locator("#work h1").first().waitFor();
      for (const size of sizes) {
        await page.setViewportSize(size);
        for (const view of views) {
          await page.goto(origin + "/#" + view);
          await page.locator("#work h1").first().waitFor();
          await expect(page.locator(".rail [aria-current]")).toHaveAttribute("data-nav", view);
          if (["panel", "command"].includes(view)) {
            await expect(page.getByTestId("admin-sales")).toHaveText("Bs 504,00");
          }
          if (["kitchen", "bar"].includes(view)) {
            await expect(page.locator(".ops-k-ticket")).toHaveCount(3);
            const heights = await page.locator(".ui-ticket").evaluateAll((buttons) =>
              buttons.map((button) => button.getBoundingClientRect().height));
            assert.equal(heights.length, 2);
            assert.ok(heights.every((height) => height >= 56));
          }
          if (view === "cash") {
            await page.getByTestId("cash-new").click();
            const quantity = page.locator(".ui-quantity").first();
            const box = await quantity.boundingBox();
            assert.deepEqual([box.width, box.height], [48, 48]);
            await expect(quantity).toBeDisabled();
            const confirm = page.getByTestId("confirm-order");
            await expect(confirm).toBeDisabled();
            await expect(confirm).toHaveAccessibleDescription("Añade productos de la carta.");
            if (size.width === 390) {
              const checkout = await confirm.evaluate((el) => ({
                height: el.getBoundingClientRect().height,
                width: el.getBoundingClientRect().width,
                container: parseFloat(getComputedStyle(el.parentElement).width) -
                  parseFloat(getComputedStyle(el.parentElement).paddingLeft) -
                  parseFloat(getComputedStyle(el.parentElement).paddingRight),
              }));
              assert.ok(checkout.height >= 52 && Math.abs(checkout.width - checkout.container) < 1);
            }
          }
          const shots = { panel: "01-panel", command: "03-centro-de-mando", intelligence: "05-inteligencia" };
          if (role === "admin" && size.width === 1440 && shots[view]) {
            await screenshot(page, shots[view]);
          }
          if (role === "cocina" && size.width === 1024) await screenshot(page, "04-cocina");
          if (role === "caja" && size.width === 390) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await screenshot(page, "02b-caja-movil-carta");
            await page.getByTestId("add-PROD-01").click();
            await page.getByTestId("add-PROD-05").click();
            await expect(page.getByTestId("confirm-order")).toBeEnabled();
            await expect(page.getByTestId("cart-total")).toHaveText("Bs 36,00");
            await page.getByTestId("confirm-order").scrollIntoViewIfNeeded();
            await screenshot(page, "02-caja-movil");
            await page.reload();
            await page.locator("#work h1").first().waitFor();
          }
          await measure(page, role, view);
          if (view === "cash" && role === "caja") {
            await page.getByTestId("cash-active").click();
            await measure(page, role, "pedidos activos");
            await checkDialog(page, role, "cobrar", page.getByRole("button", { name: "Cobrar", exact: true }).first());
            await checkDialog(page, role, "cancelar pedido", page.getByRole("button", { name: "Cancelar pedido", exact: true }).first());
          }
          if (view === "panel") {
            await checkDialog(page, role, "cerrar jornada", page.getByRole("button", { name: "Cerrar jornada", exact: true }));
          }
          if (view === "demo") {
            await checkDialog(page, role, "restaurar escenario", page.getByRole("button", { name: "Restaurar escenario", exact: true }));
          }
          if (view === "intelligence") {
            const approve = page.getByTestId("ai-approve-demand");
            const reject = page.getByTestId("ai-reject-demand");
            assert.ok(await approve.evaluate((button) => button.classList.contains("ui-primary") &&
              button.nextElementSibling?.classList.contains("ui-reject")));
            await checkDialog(page, role, "aprobar", approve);
            await checkDialog(page, role, "rechazar", reject);
            for (const tab of ["assumptions", "comparison", "impact", "usage"]) {
              await page.getByTestId("ai-tab-" + tab).click();
              await measure(page, role, "intelligence/" + tab);
            }
          }
        }
        await page.getByRole("button", { name: "EN", exact: true }).click();
        await expect(page.locator("html")).toHaveAttribute("lang", "en");
        await measure(page, role, "EN");
        await page.getByRole("button", { name: "ES", exact: true }).click();
      }
    } finally {
      await context.close();
    }
  }

  const context = await browser.newContext({ viewport: sizes[0] });
  try {
    await stateStrip(context);
  } finally {
    await context.close();
  }
  assert.deepEqual(errors, []);
  report.erroresConsola = errors.length;
} finally {
  try {
    if (admin) {
      await reset(admin);
      const clean = await state(admin);
      assert.equal(clean.summary.sales, 0);
      assert.equal(clean.tickets.length, 0);
      assert.ok(clean.orders.every((row) => row.historical));
      assert.ok(clean.ingredients.every((row) => row.stock === row.initialStock));
      report.demoRestaurada = true;
    }
  } finally {
    await browser.close();
    await app.close();
  }
}
await writeFile(output("verificacion.json"), JSON.stringify(report, null, 2) + "\n");
console.log("Botones verificados en", report.mediciones.length, "estados y la demo quedó restaurada.");
