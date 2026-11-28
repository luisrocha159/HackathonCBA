import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./store.js";
import { createApp } from "./http.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dbPath =
  process.env.DB_PATH || path.join(root, "data", "el-valle.sqlite");
mkdirSync(path.dirname(dbPath), { recursive: true });
const store = createStore(dbPath),
  app = createApp({ store });
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3000);
app.listen(port, host, () =>
  console.log(
    `El Valle disponible en http://${host}:${port}\nOperación e IA locales. Datos persistentes: ${dbPath}\nPerfiles demo: admin/1234, caja/1111, cocina/2222, barra/3333. Configura los PIN mediante variables de entorno para uso real.`,
  ),
);
app.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Puerto ${port} ocupado. Usa otra variable PORT.`
      : error,
  );
  store.close();
  process.exitCode = 1;
});
const stop = () =>
  app.close(() => {
    store.close();
    process.exit(0);
  });
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
