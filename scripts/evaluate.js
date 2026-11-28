import { mkdirSync, writeFileSync } from "node:fs";
import { evaluateLab } from "../web/src/ai/lab.ts";

const result = evaluateLab();
mkdirSync("docs/evidence", { recursive: true });
writeFileSync(
  "docs/evidence/evaluacion-ia.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.table(result.rows);
