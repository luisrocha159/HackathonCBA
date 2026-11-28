// Ejecutar después de npm run build. Recorre la demo con los PIN públicos sin modificar sus datos.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "playwright/test";
import { preview } from "vite";

const folder = new URL("../docs/evidence/menu-lateral/", import.meta.url);
await mkdir(folder, { recursive: true });
const server = await preview({
  configFile: "web/vite.config.ts",
  preview: { port: 0, host: "127.0.0.1" },
  logLevel: "error",
});
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
const sizes = [
  [1440, 900],
  [1024, 768],
  [390, 844],
];
const views = {
  admin: [
    "panel",
    "cash",
    "kitchen",
    "bar",
    "inventory",
    "costs",
    "intelligence",
    "command",
    "demo",
  ],
  caja: ["cash"],
  cocina: ["kitchen"],
  barra: ["bar"],
};
const pins = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
const errors = [],
  measurements = [];
const browser = await chromium.launch({ channel: "chrome" });
const screenshot = (page, name) =>
  page.screenshot({
    path: fileURLToPath(new URL(name + ".png", folder)),
    animations: "disabled",
  });
const rect = (page) =>
  page.locator("#work").evaluate((el) => {
    const { x, y, width } = el.getBoundingClientRect();
    return { x, y, width };
  });
async function checkTooltip(link) {
  const label = link.locator(".rail-label");
  await expect(label).toBeVisible();
  await expect(link).toHaveAccessibleName(await label.innerText());
  const fullyVisible = await label.evaluate(
    (el) =>
      new Promise((resolve) => {
        const observer = new IntersectionObserver((entries) => {
          observer.disconnect();
          resolve(entries[0].intersectionRatio > 0.99);
        });
        observer.observe(el);
      }),
  );
  assert.ok(fullyVisible, "La etiqueta debe quedar fuera del recorte del menú");
}
async function shots(page, view, width) {
  if (width !== 1440 && !(width === 390 && view === "panel")) return;
  for (const lang of ["es", "en"]) {
    await page
      .getByRole("button", { name: lang.toUpperCase(), exact: true })
      .click();
    const open = page.getByRole("button", {
      name: lang === "es" ? "Abrir menú" : "Open menu",
      exact: true,
    });
    if (width === 1440)
      await screenshot(page, view + "-" + lang + "-contraido");
    await open.click();
    await expect(page.locator(".rail nav a").first()).toBeFocused();
    await expect(page.locator(".rail-toggle")).toHaveAccessibleName(
      lang === "es" ? "Cerrar menú" : "Close menu",
    );
    await screenshot(
      page,
      (width === 390 ? "celular-" : "") + view + "-" + lang + "-abierto",
    );
    await page.locator(".rail-toggle").click();
    await expect(open).toBeFocused();
  }
  await page.getByRole("button", { name: "ES", exact: true }).click();
}
async function checkSize(page, role, width, height) {
  await page.setViewportSize({ width, height });
  const mobile = width <= 760,
    rail = page.locator(".rail"),
    first = rail.locator("nav a").first();
  const trigger = page.getByRole("button", { name: "Abrir menú", exact: true });
  for (const view of views[role]) {
    // Llegar a cada vista por el mismo menú que usa el operador.
    await trigger.click();
    await rail.locator('[data-nav="' + view + '"]').click();
    await expect(trigger).toBeFocused();
    await expect(page.locator(".rail [aria-current=page]")).toHaveAttribute(
      "data-nav",
      view,
    );
    await page.locator("#work h1").first().waitFor({ state: "visible" });
    await page.evaluate(() => window.scrollTo(0, 0));
    if (mobile) await expect(rail).toBeHidden();
    else {
      await expect(rail).toHaveCSS("width", "70px");
      const icon = rail.locator('[data-nav="' + view + '"]');
      await icon.hover();
      await checkTooltip(icon);
      await page.mouse.move(width - 8, 4);
    }
    await page.locator(".skip").focus();
    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    const buttonBox = await trigger.boundingBox();
    assert.ok(buttonBox.width >= 44 && buttonBox.height >= 44);
    const before = await rect(page);
    await page.keyboard.press("Enter");
    await expect(first).toBeFocused();
    const after = await rect(page);
    assert.deepEqual(after, before);
    await expect(rail).toHaveCSS("width", "240px");
    assert.equal(
      await page.locator(".workspace-body").evaluate((el) => el.inert),
      true,
    );
    const sizes = await rail
      .locator("a, button")
      .evaluateAll((elements) =>
        elements.map((el) => [el.offsetWidth, el.offsetHeight]),
      );
    assert.ok(sizes.every(([w, h]) => w >= 44 && h >= 44));
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    if (!mobile) {
      const icon = rail.locator('[data-nav="' + view + '"]');
      for (let step = 0; step <= views[role].indexOf(view); step++)
        await page.keyboard.press("Tab");
      await expect(icon).toBeFocused();
      await checkTooltip(icon);
    }
    await trigger.click();
    if (mobile) await page.touchscreen.tap(width - 10, Math.floor(height / 2));
    else await page.mouse.click(width - 10, Math.floor(height / 2));
    await expect(trigger).toBeFocused();
    await expect(page.locator(".nav-shade")).toHaveCount(0);
    const dark = await page
      .locator(".workspace-body")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    if (["kitchen", "bar"].includes(view))
      assert.equal(dark, "rgb(22, 33, 29)");
    const entry = { role, view, viewport: [width, height], before, after };
    if (role === "admin" && (view === "command" || view === "panel"))
      await shots(page, view, width);
    if (view === "command") {
      await page
        .getByRole("button", { name: "Pantalla completa", exact: true })
        .click();
      await expect
        .poll(() => page.evaluate(() => !!document.fullscreenElement))
        .toBe(true);
      await expect(rail).toBeHidden();
      await expect(page.locator(".topline")).toBeHidden();
      await page
        .getByRole("button", {
          name: "Salir de pantalla completa",
          exact: true,
        })
        .click();
      entry.pantallaCompleta = true;
    }
    measurements.push(entry);
  }
}
try {
  for (const [role, pin] of Object.entries(pins)) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      hasTouch: true,
      locale: "es-BO",
      timezoneId: "America/La_Paz",
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().split("?")[0]);
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(origin);
      await page.locator('[data-role="' + role + '"]').click();
      const dialog = page.getByRole("dialog");
      for (const digit of pin)
        await dialog.getByRole("button", { name: digit, exact: true }).click();
      await dialog.locator("[type=submit]").click();
      await page.locator("#work h1").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      for (const [width, height] of sizes)
        await checkSize(page, role, width, height);
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(errors, []);
  await writeFile(
    new URL("verificacion.json", folder),
    JSON.stringify(
      {
        navegador: "Chrome " + browser.version(),
        errores: errors,
        medidas: measurements,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    measurements.length +
      " combinaciones verificadas; cero errores de consola o página.",
  );
} finally {
  await browser.close();
  await server.close();
}
