import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
const target = "http://127.0.0.1:" + (process.env.PORT || 3000);
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), tailwind()],
  server: {
    host: "127.0.0.1",
    proxy: Object.fromEntries(
      [
        "/api",
        "/presentation",
        "/reference",
        "/styles.css",
        "/ui.js",
        "/assets/brand.svg",
        "/assets/plate.svg",
      ].map((path) => [path, { target, changeOrigin: false }]),
    ),
  },
});
