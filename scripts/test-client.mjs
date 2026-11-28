import { createClient } from "@supabase/supabase-js";
import { loadEnvFile } from "node:process";
loadEnvFile(new URL("../.env.local", import.meta.url));
const url = process.env.VITE_SUPABASE_URL;
if (url !== "https://mwubilvziwyuvlnpvred.supabase.co")
  throw Error("Los ensayos restauran únicamente la demo llajta-pass.");
export function publicClient() {
  return createClient(url, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
const pins = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
export async function station(role) {
  const client = publicClient();
  const { error } = await client.auth.signInWithPassword({
    email: role + "@elvalle.example",
    password: "ElValle-demo-" + pins[role],
  });
  if (error)
    throw Error(
      "No se pudo iniciar el puesto " + role + " (" + error.status + ").",
    );
  return client;
}
export async function rpc(client, name, payload) {
  const { data, error } = await client.rpc(
    name,
    payload === undefined ? {} : { payload },
  );
  if (error) throw Error(name + " [" + error.code + "]: " + error.message);
  return data;
}
export const reset = (client) =>
  rpc(client, "restaurar_escenario", { confirm: "RESTAURAR" });
export const state = (client) => rpc(client, "obtener_estado");
