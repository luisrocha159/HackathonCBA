import { readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
}
const js = ["server", "public", "scripts", "tests"]
  .flatMap(files)
  .filter((f) => /\.(?:c|m)?js$/.test(f));
for (const file of js)
  execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
const css = ["public/styles.css", "public/presentation.css"];
for (const file of css) {
  const s = readFileSync(file, "utf8");
  if (s.split("{").length !== s.split("}").length)
    throw new Error(`Llaves desbalanceadas: ${file}`);
}
console.log(
  `Sintaxis válida en ${js.length} archivos JavaScript. CSS con llaves balanceadas.`,
);
