import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";
import { strings, type Language } from "./i18n";
export function UpdateNotice({ lang }: { lang: Language }) {
  const [refresh, setRefresh] = useState<null | (() => Promise<void>)>(null);
  useEffect(() => {
    const update = registerSW({
      immediate: true,
      onNeedRefresh() {
        setRefresh(() => () => update(true));
      },
    });
  }, []);
  const { updateAvailable, updateNow } = strings(lang).app;
  return refresh ? (
    <aside className="network" role="status">
      {updateAvailable}{" "}
      <button className="ui-button" onClick={() => void refresh()}>{updateNow}</button>
    </aside>
  ) : null;
}
