export function operationKey(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  // getRandomValues también está disponible en HTTP de una red local.
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
