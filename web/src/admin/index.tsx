import { useEffect, useRef, useState } from "react";
import { Panel } from "./Panel";
import { Inventory } from "./Inventory";
import { Costs } from "./Costs";
import { Intelligence } from "./Intelligence";
import { translator } from "./messages";
import { Notice } from "./ui";
import { AdminStatus, type AdminProps } from "./settings";
import "./admin.css";

const pages = {
  panel: Panel,
  inventory: Inventory,
  costs: Costs,
  intelligence: Intelligence,
};

export function Admin({
  view,
  inventoryTab,
  state,
  lang,
  actions,
  offline,
  compact = false,
}: AdminProps) {
  const [saved, setSaved] = useState(false),
    timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function notifySaved() {
    setSaved(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(false), 3200);
  }
  const Page = pages[view];
  return (
    <AdminStatus.Provider value={{ offline, saved: notifySaved }}>
      <div
        className={"adm" + (compact ? " adm-compact" : "")}
        data-testid={"admin-" + view}
      >
        {offline && !compact && (
          <p className="adm-info">{translator(lang)("offlineWrite")}</p>
        )}
        {saved && (
          <div className="adm-toast">
            <Notice text={translator(lang)("saved")} />
          </div>
        )}
        <Page
          inventoryTab={inventoryTab}
          state={state}
          lang={lang}
          actions={actions}
          offline={offline}
          compact={compact}
        />
      </div>
    </AdminStatus.Provider>
  );
}
