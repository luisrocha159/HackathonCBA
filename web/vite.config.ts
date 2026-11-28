import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
const resolve = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const security = JSON.parse(readFileSync(resolve("../vercel.json"), "utf8"))
  .headers[0].headers;
export default defineConfig({
  root: resolve("."),
  define: { "import.meta.env.LOCAL_DESIGN_PREVIEW": !process.env.VERCEL },
  envDir: resolve(".."),
  publicDir: resolve("../public"),
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "supabase", test: /node_modules\/@supabase\// }, { name: "graficos", test: /node_modules\/recharts\// }],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        id: "/",
        name: "El Valle · Silpanchería",
        short_name: "El Valle",
        lang: "es-BO",
        description: "Caja, cocina, barra y compras de El Valle.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#faf7ef",
        theme_color: "#174b39",
        icons: [
          {
            src: "/generated/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/generated/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/generated/maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: [
          "**/*.{js,css,html,svg,woff,woff2,png,json,webmanifest}",
        ],
        navigateFallback: "/index.html",
        // Las vistas de la app usan fragmentos. Solo su documento necesita el fallback.
        navigateFallbackAllowlist: [/^\/(?:index\.html)?(?:\?.*)?$/],
      },
    }),
  ],
  server: { host: "127.0.0.1" },
  preview: {
    host: "127.0.0.1",
    headers: Object.fromEntries(
      security.map(({ key, value }: { key: string; value: string }) => [
        key,
        value,
      ]),
    ),
  },
});
