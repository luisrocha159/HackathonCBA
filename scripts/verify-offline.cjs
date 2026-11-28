// npm run build && node scripts/verify-offline.cjs. El servidor usa una base temporal propia.
const { chromium, expect } = require("playwright/test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { mkdtemp, rm, access } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
async function start(db, port) {
  const child = spawn(process.execPath, ["server/index.js"], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      DB_PATH: db,
      ADMIN_PIN: "1234",
      CAJA_PIN: "1111",
      COOKIE_SECURE: "0",
    },
  });
  const url = await new Promise((resolve, reject) => {
    let stdout = "",
      stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      const match = stdout.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolve(match[0]);
    });
    child.once("error", reject);
    child.once("exit", (code) =>
      reject(new Error("Servidor terminado (" + code + "): " + stderr)),
    );
  });
  return {
    url,
    async stop() {
      const done = once(child, "exit");
      child.kill("SIGTERM");
      await done;
    },
  };
}
async function login(page, role, pin) {
  await page.locator('[data-role="' + role + '"]').click();
  await page.locator("[name=pin]").fill(pin);
  await page.locator("[type=submit]").click();
  await page.locator(".workspace").waitFor();
}
async function run() {
  await access(path.join(root, "web/dist/index.html"));
  const dir = await mkdtemp(path.join(tmpdir(), "el-valle-sin-red-")),
    db = path.join(dir, "demo.sqlite");
  let backend, browser;
  try {
    backend = await start(db, 0);
    const { url } = backend,
      port = new URL(url).port;
    const args = ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"];
    try {
      browser = await chromium.launch({ channel: "chrome", args });
    } catch (error) {
      if (!/distribution|executable|installed/i.test(error.message))
        throw error;
      browser = await chromium.launch({ args });
    }
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "es-BO",
    });
    const external = [];
    context.on("request", (req) => {
      const u = new URL(req.url());
      if (u.protocol.startsWith("http") && u.origin !== url)
        external.push(u.href);
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await login(page, "caja", "1111");
    const toggle = page.getByRole("button", {
      name: "Navegación",
      exact: true,
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect
      .poll(() =>
        page.evaluate(() => !!document.activeElement?.closest(".rail")),
      )
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
    const search = page.getByRole("searchbox");
    await search.fill("clasico");
    await expect(page.locator(".ops-product")).toHaveCount(1);
    await page.getByTestId("add-PROD-01").click();
    await expect(search).toHaveValue("clasico");
    await expect(page.getByTestId("cart-total")).toHaveText("Bs 28,00");
    const draft = () =>
      page.evaluate(() => JSON.parse(sessionStorage.getItem("valle-draft")));
    const key = (await draft()).orderKey;
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await backend.stop();
    backend = undefined;
    await page.locator(".network").waitFor();
    await page.getByTestId("confirm-order").click();
    await expect(page.getByTestId("confirm-order")).toBeEnabled();
    assert.equal((await draft()).orderKey, key);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Vuelve a conectar con El Valle" }),
    ).toBeVisible();
    await expect(page.locator("#offline-draft")).toContainText(/1 unidad\b/);
    backend = await start(db, port);
    await page.locator("#retry").click();
    await login(page, "caja", "1111");
    assert.equal((await draft()).orderKey, key);
    await expect(page.getByTestId("cart-total")).toHaveText("Bs 28,00");
    await page.getByTestId("confirm-order").click();
    await expect(page.getByTestId("cart-total")).toHaveText("Bs 0,00");
    await page.getByTestId("cash-active").click();
    await expect(page.locator(".ops-order-row")).toHaveCount(1);
    await expect(page.locator(".ops-order-row")).toContainText("Bs 28,00");
    await page.getByRole("button", { name: /Historial/ }).click();
    await expect(page.locator(".ops-order-row")).toHaveCount(3);
    // Un segundo puesto comprueba los mismos datos persistidos.
    const admin = await browser.newPage({
      viewport: { width: 390, height: 844 },
      locale: "es-BO",
    });
    await admin.goto(url);
    await login(admin, "admin", "1234");
    await admin.goto(url + "/#inventory");
    const low = admin.getByRole("button", { name: /Bajo mínimo/ });
    await low.click();
    await expect(
      admin.getByText("Ningún insumo coincide con estos filtros."),
    ).toBeVisible();
    await low.click();
    await admin.getByRole("textbox", { name: "Buscar insumo" }).fill("naranja");
    await expect(admin.locator("[data-testid^=stock-]")).toHaveCount(1);
    await admin.getByRole("button", { name: "Registrar merma" }).click();
    await admin.locator("dialog select").selectOption("INS-10");
    await expect(
      admin.getByRole("spinbutton", { name: /Cantidad.*ml/ }),
    ).toBeVisible();
    await admin.keyboard.press("Escape");
    await admin.goto(url + "/#kitchen");
    await admin.getByRole("button", { name: "Pendiente", exact: true }).click();
    await expect(admin.locator(".ops-k-ticket")).toHaveCount(1);
    await admin.getByTestId("advance-Cocina-101").click();
    await admin
      .getByRole("button", { name: "En preparación", exact: true })
      .click();
    await expect(admin.locator(".ops-k-ticket")).toHaveCount(1);
    assert.deepEqual(external, []);
    console.log(
      "Servidor detenido y reiniciado. Borrador conservado y cobro pendiente único de Bs 28. Filtros y unidades verificados en móvil.",
    );
  } finally {
    await browser?.close();
    await backend?.stop();
    await rm(dir, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
