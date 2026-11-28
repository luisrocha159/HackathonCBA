import { esc } from "./ui.js";

const container = document.querySelector("#tables");
try {
  const response = await fetch("/generated/paquete.json");
  if (!response.ok) throw new Error("No se pudo abrir el paquete oficial.");
  const tables = await response.json();
  container.innerHTML = tables.map(({ title, columns, rows }) =>
    `<details class="panel recipe" id="tabla-${title.slice(0, 2)}"><summary><strong>${esc(title)}</strong><span>${rows.length} filas</span></summary>
     <div class="table-scroll" tabindex="0" role="region" aria-label="${esc(title)}"><table><thead><tr>${columns.map(c => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
     <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`
  ).join("");
  container.querySelector("details").open = true;
} catch (error) {
  container.textContent = error.message;
}
