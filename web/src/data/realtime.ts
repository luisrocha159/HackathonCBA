import { supabase } from "./client";

export function observeVersion(owner: string, refresh: () => void) {
  const channel = supabase
    .channel("jornada:" + owner)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "sincronizacion" },
      refresh,
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") refresh();
    });
  return () => {
    void supabase.removeChannel(channel);
  };
}
