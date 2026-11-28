import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { createStore } from "./store.js";
import { createApp } from "./http.js";
import { buildRoot } from "./static.js";

const root = fileURLToPath(new URL("../", import.meta.url));
if (!existsSync(path.join(buildRoot, "index.html"))) {
  console.warn("Falta la interfaz compilada. Ejecuta npm run build para generar web/dist.");
}
const dbPath =
  process.env.DB_PATH || path.join(root, "data", "el-valle.sqlite");
mkdirSync(path.dirname(dbPath), { recursive: true });
const store = createStore(dbPath),
  app = createApp({ store });
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3000);
app.listen(port, host, () => {
  const address = app.address();
  const localHost = host === "0.0.0.0" ? "127.0.0.1" : host.includes(":") ? "[" + host + "]" : host;
  console.log(`El Valle disponible en http://${localHost}:${address.port}`);
  if (host === "0.0.0.0") {
    for (const entries of Object.values(networkInterfaces())) {
      for (const network of entries || []) {
        if (network.family === "IPv4" && !network.internal)
          console.log(`Desde la red del restaurante: http://${network.address}:${address.port}`);
      }
    }
  }
  console.log(`Operación e IA locales. Datos persistentes: ${dbPath}`);
});
app.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Puerto ${port} ocupado. Usa otra variable PORT.`
      : error,
  );
  store.close();
  process.exitCode = 1;
});
const stop = () => {
  app.close(() => {
    store.close();
    process.exit(0);
  });
  app.closeAllConnections();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
