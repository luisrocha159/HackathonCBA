import { createClient } from "@supabase/supabase-js";
import { loadEnvFile } from "node:process";

loadEnvFile(new URL("../.env.local", import.meta.url));
const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (url !== "https://mwubilvziwyuvlnpvred.supabase.co" || !key)
  throw Error("Revisa el proyecto y la clave de administración en .env.local.");
const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const roles = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({
    page,
    perPage: 100,
  });
  if (error)
    throw Error("Auth rechazó la consulta de usuarios (" + error.status + ").");
  users.push(...data.users);
  if (data.users.length < 100) break;
}
for (const [rol, pin] of Object.entries(roles)) {
  const email = rol + "@elvalle.example";
  let user = users.find((u) => u.email === email);
  if (!user) {
    const response = await supabase.auth.admin.createUser({
      email,
      password: "ElValle-demo-" + pin,
      email_confirm: true,
    });
    if (response.error)
      throw Error(
        "Auth no pudo crear el puesto " +
          rol +
          " (" +
          response.error.status +
          ").",
      );
    user = response.data.user;
  }
  const { error } = await supabase
    .from("personal")
    .upsert({ user_id: user.id, rol }, { onConflict: "user_id" });
  if (error)
    throw Error("No se pudo asignar el rol " + rol + " (" + error.code + ").");
  console.log("Puesto preparado:", rol);
}
