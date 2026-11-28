import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const files = [
  ["output/pdf/El-Valle-presentacion.pdf", "application/pdf"],
  ["docs/evidence/El-Valle-demo.webm", "video/webm"],
  ["docs/evidence/El-Valle-demo.mp4", "video/mp4"],
  ["docs/DECLARACION_IA.md", "text/markdown"],
  ["docs/sources/paquete-datos-hackathon-cochabamba.pdf", "application/pdf"],
];

export async function verifyDeliverables(browser, origin) {
  const results = [];
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    for (const [path, mime] of files) {
      await page.goto(origin);
      await page.waitForFunction(() =>
        Boolean(navigator.serviceWorker.controller),
      );
      const controller = await page.evaluate(
        () => navigator.serviceWorker.controller.scriptURL,
      );
      assert.equal(controller, origin + "/sw.js");
      const url = origin + "/entregables/" + path.split("/").at(-1);
      // Chrome entrega algunos documentos a su visor o gestor de descargas.
      const response = page.waitForResponse(
        (r) => r.url() === url && r.request().isNavigationRequest(),
      );
      const [document] = await Promise.all([
        response,
        page.goto(url, { waitUntil: "commit" }).catch((e) => {
          if (!/Download is starting|net::ERR_ABORTED/.test(e.message)) throw e;
        }),
      ]);
      const type = (await document.headerValue("content-type")).split(";")[0];
      assert.equal(type, mime, path);
      assert.ok([200, 206].includes(document.status()));
      // El visor de video puede solicitar rangos. Cotejar también el archivo completo.
      const download = await context.request.get(url);
      assert.equal(download.status(), 200);
      const bytes = await download.body();
      assert.ok(
        bytes.equals(await readFile(new URL("../" + path, import.meta.url))),
        path,
      );
      results.push({
        archivo: path,
        controlador: controller,
        tipo: type,
        httpNavegacion: document.status(),
        servidoPorSW: document.fromServiceWorker(),
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }
  } finally {
    await context.close();
  }
  return results;
}
