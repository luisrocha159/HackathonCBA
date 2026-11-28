import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { tables } from "./official-data.mjs";
const dir = new URL("../public/generated/", import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL("paquete.json", dir), JSON.stringify(tables));
const brand = new URL("../public/assets/brand.svg", import.meta.url);
for (const size of [192, 512]) {
  await sharp(brand.pathname, { density: 600 })
    .resize(size, size)
    .png()
    .toFile(new URL("icon-" + size + ".png", dir).pathname);
}
const symbol = await sharp(brand.pathname, { density: 600 })
  .resize(340, 340)
  .png()
  .toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: "#123f43" },
})
  .composite([{ input: symbol, gravity: "center" }])
  .png()
  .toFile(new URL("maskable.png", dir).pathname);
