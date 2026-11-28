import { mkdirSync, writeFileSync } from "node:fs";
import { evaluateLab } from "../web/src/ai/lab.ts";

import pricingCase from "../tests/fixtures/casos-ia/precios.json" with { type: "json" };
import { evaluateImpactReference } from "../web/src/ai/impact.ts";

const result = {
  ...evaluateLab(),
  impact: evaluateImpactReference(pricingCase.asOf),
};
mkdirSync("docs/evidence", { recursive: true });
writeFileSync(
  "docs/evidence/evaluacion-ia.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.table(result.rows);
