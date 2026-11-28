import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const buildRoot = fileURLToPath(new URL("../web/dist", import.meta.url));
const publicRoot = fileURLToPath(new URL("../public", import.meta.url));
const publicFiles = new Set([
  "/presentation.html", "/presentation.css", "/presentation.js",
  "/reference.html", "/reference.js", "/styles.css", "/ui.js",
  "/assets/plate.svg", "/assets/brand.svg", "/sw.js", "/offline.html", "/offline.js",
]);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".woff": "font/woff", ".json": "application/json", ".webmanifest": "application/manifest+json",
};

export async function serveStatic(req, res, pathname, dist, send) {
  if (!["GET", "HEAD"].includes(req.method)) return send(res, 405, { error: "Método no permitido." });
  let route;
  try {
    route = decodeURIComponent(pathname);
  } catch {
    return send(res, 400, { error: "Ruta inválida." });
  }
  const root = publicFiles.has(route) ? publicRoot : dist;
  const filename = path.resolve(root, "." + (route === "/" ? "/index.html" : route));
  if (!filename.startsWith(path.resolve(root) + path.sep) || route.includes("\\") || route.includes("\0"))
    return send(res, 404, { error: "Archivo no encontrado." });
  try {
    const data = await readFile(filename);
    res.writeHead(200, {
      "Content-Type": types[path.extname(filename)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    if (route === "/" || route === "/index.html") return send(res, 503, { error: "Falta web/dist/index.html. Ejecuta npm run build para preparar la interfaz." });
    return send(res, 404, { error: "Archivo no encontrado." });
  }
}
