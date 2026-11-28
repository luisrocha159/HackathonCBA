import { mkdirSync, writeFileSync } from "node:fs";
import { evaluateLab } from "../server/intelligence.js";
const result = evaluateLab();
mkdirSync("docs/evidence", { recursive: true });
writeFileSync(
  "docs/evidence/evaluacion-ia.json",
  JSON.stringify(result, null, 2),
);
console.log(
  JSON.stringify(
    {
      source: result.source,
      cases: result.points.length,
      modelMae: result.modelMae,
      baselineMae: result.baselineMae,
      improvement: result.improvement,
      warning: result.warning,
    },
    null,
    2,
  ),
);
