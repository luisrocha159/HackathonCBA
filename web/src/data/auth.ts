import { supabase, authStorageKey } from "./client";
import type { Role } from "../types";

// Sólo identifica la sesión de este dispositivo al arrancar sin red.
// El rol se obtiene de obtener_estado(), nunca de la dirección de correo.
export function rememberedOwner(): string | null {
  try {
    return (
      JSON.parse(localStorage.getItem(authStorageKey) ?? "null")?.user?.id ??
      null
    );
  } catch {
    return null;
  }
}
export function listenToAuth(onChange: (id: string | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) =>
    onChange(session?.user.id ?? null),
  );
  return () => data.subscription.unsubscribe();
}
export async function signIn(role: Role, pin: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: role + "@elvalle.example",
    password: "ElValle-demo-" + pin,
  });
  if (error) throw error;
}
export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error && rememberedOwner()) throw error;
}
