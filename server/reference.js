import { readFileSync } from "node:fs";

// En la exportación de Google Docs cada celda ocupa una línea.
const lines = readFileSync(new URL("../docs/sources/datos-oficiales.txt", import.meta.url), "utf8")
  .split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
function section(number) {
  const start = lines.findIndex((line) => line.startsWith(number + ". "));
  const end = lines.findIndex((line) => line.startsWith((number + 1) + ". "));
  if (start < 0 || end <= start) throw new Error("Falta la sección oficial " + number);
  return lines.slice(start + 1, end);
}
function rows(cells, idPattern, width) {
  const result = [];
  for (let i = 0; i < cells.length; i++) {
    if (!idPattern.test(cells[i])) continue;
    const row = cells.slice(i, i + width);
    if (row.length !== width) throw new Error("Fila oficial incompleta: " + cells[i]);
    result.push(row);
    i += width - 1;
  }
  return result;
}
export const menuRows = rows(section(1), /^PROD-\d+$/, 7);
export const stockRows = rows(section(2), /^INS-\d+$/, 7);
export const priceRows = rows(section(4), /^PH-\d+$/, 7);
export const saleRows = rows(section(5), /^PED-\d+$/, 8);
export const wasteRows = rows(section(6), /^MER-\d+$/, 7);
const unitPrices = new Map(stockRows.map(([id, , , , price]) => [id, price.split(" ")[0]]));
const recipeCells = section(3);
export const recipeRows = [];
let product;
for (let i = 0; i < recipeCells.length; i++) {
  const heading = recipeCells[i].match(/^(PROD-\d+):/);
  if (heading) product = heading[1];
  if (!/^INS-\d+$/.test(recipeCells[i])) continue;
  const [id, name, quantity, unit] = recipeCells.slice(i, i + 4);
  // En la tabla de bebidas el costo por unidad está en el catálogo de insumos.
  const beverage = menuRows.find(([id]) => id === product)?.[3] === "Barra";
  const cost = beverage ? unitPrices.get(id) : recipeCells[i + 4];
  const subtotal = recipeCells[i + (beverage ? 4 : 5)];
  recipeRows.push([product, id, name, quantity, unit, cost, subtotal]);
}
export const priceNotes = new Map(priceRows.map(([id, , , , , , note]) => [id, note]));
export const wasteReasons = new Map(wasteRows.map(([id, , , , , , reason]) => [id, reason]));

export const tables = [
  { title: "01 · Menú", columns: ["Producto", "Nombre oficial", "Categoría", "Área", "Venta (Bs)", "Costo base (Bs)", "Margen bruto"], rows: menuRows },
  { title: "02 · Recetas", columns: ["Producto", "Insumo", "Ingrediente", "Cantidad", "Unidad", "Costo unitario (Bs)", "Subtotal (Bs)"], rows: recipeRows },
  { title: "03 · Proveedores", columns: ["Proveedor", "Insumo", "Nombre", "Unidad", "Costo inicial"], rows: stockRows.map(([id, name, unit, supplier, cost]) => [supplier, id, name, unit, cost]) },
  { title: "04 · Precios históricos", columns: ["Registro", "Insumo", "Proveedor", "Fecha", "Precio (Bs)", "Unidad", "Observación"], rows: priceRows },
  { title: "05 · Inventario", columns: ["Insumo", "Nombre", "Unidad", "Proveedor", "Costo inicial", "Stock inicial", "Mínimo"], rows: stockRows },
  { title: "06 · Pedidos y ventas", columns: ["Pedido", "Fecha y hora", "Modalidad", "Producto", "Cantidad", "Precio (Bs)", "Subtotal (Bs)", "Estado en el paquete"], rows: saleRows },
  { title: "07 · Mermas", columns: ["Merma", "Fecha", "Insumo", "Nombre registrado", "Pérdida", "Unidad", "Motivo"], rows: wasteRows },
];
