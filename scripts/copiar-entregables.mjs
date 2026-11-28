import { copyFile, mkdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const dest = new URL("web/dist/entregables/", root);
await mkdir(dest, { recursive: true });
for (const path of [
  "docs/evidence/El-Valle-demo.webm",
  "docs/evidence/El-Valle-demo.mp4",
  "output/pdf/El-Valle-presentacion.pdf",
  "docs/DECLARACION_IA.md",
  "docs/sources/paquete-datos-hackathon-cochabamba.pdf",
]) {
  await copyFile(new URL(path, root), new URL(path.split("/").at(-1), dest));
}
