// Un fallo de lectura posterior no convierte una escritura confirmada en un fallo.
export function operationKey(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  // getRandomValues también está disponible en HTTP de una red local.
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function commitAndSync(commit, synchronize) {
  const result = await commit();
  try {
    await synchronize();
    return { result, synchronized: true };
  } catch (syncError) {
    return { result, synchronized: false, syncError };
  }
}
