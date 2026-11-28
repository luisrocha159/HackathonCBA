const draft = document.getElementById("offline-draft");
try {
  const saved = JSON.parse(sessionStorage.getItem("valle-draft") || "null");
  const count = Object.values(saved?.cart || {}).reduce((sum, n) => sum + Number(n), 0);
  if (count > 0) {
    draft.hidden = false;
    draft.textContent = `Esta pestaña conserva un borrador con ${count} ${count === 1 ? "unidad" : "unidades"}. Al reconectar podrás revisarlo en Nuevo pedido.`;
  }
} catch {}
document.getElementById("retry").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  const status = document.getElementById("retry-status");
  status.textContent = "Buscando el servidor local…";
  try {
    const response = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok || !(await response.json()).ok) throw new Error();
    if (location.pathname === "/offline.html") location.replace("/");
    else location.reload();
  } catch {
    status.textContent = "El servidor todavía no responde. Revisa la red y vuelve a intentar.";
    button.disabled = false;
  }
});
