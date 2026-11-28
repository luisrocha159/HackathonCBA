const english = localStorage.getItem("valle-lang") === "en";
if (english) {
  document.documentElement.lang = "en";
  document.title = "Local connection · El Valle";
  document.querySelector("h1").textContent = "Reconnect to El Valle";
  document.querySelector("h1 + p").textContent = "Check that the restaurant computer and local server are running. Connect your device to the same local network.";
  document.getElementById("retry").textContent = "Reconnect";
}
const draft = document.getElementById("offline-draft");
try {
  const saved = JSON.parse(sessionStorage.getItem("valle-draft") || "null");
  const count = Object.values(saved?.cart || {}).reduce((sum, n) => sum + Number(n), 0);
  if (count > 0) {
    draft.hidden = false;
    draft.textContent = english ? `This tab has a draft with ${count} ${count === 1 ? "item" : "items"}. Reconnect to review it.` : `Esta pestaña conserva un borrador con ${count} ${count === 1 ? "unidad" : "unidades"}. Al reconectar podrás revisarlo en Nuevo pedido.`;
  }
} catch {}
document.getElementById("retry").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  const status = document.getElementById("retry-status");
  status.textContent = english ? "Connecting to the local server…" : "Buscando el servidor local…";
  try {
    const response = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok || !(await response.json()).ok) throw new Error();
    if (location.pathname === "/offline.html") location.replace("/");
    else location.reload();
  } catch {
    status.textContent = english ? "The server is still unavailable. Check the network and try again." : "El servidor todavía no responde. Revisa la red y vuelve a intentar.";
    button.disabled = false;
  }
});
