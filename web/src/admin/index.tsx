import { useEffect, useRef, useState } from "react";
import { Panel } from "./Panel";
import { Inventory } from "./Inventory";
import { Costs } from "./Costs";
import { Intelligence } from "./Intelligence";
import { Demo } from "./Demo";
import { translator } from "./messages";
import { Notice } from "./ui";
import type { AdminProps } from "./settings";
import "./admin.css";

const pages = {
  panel: Panel,
  inventory: Inventory,
  costs: Costs,
  intelligence: Intelligence,
  demo: Demo,
};

export function Admin({
  view,
  state,
  lang,
  mutate,
  compact = false,
}: AdminProps) {
  const [saved, setSaved] = useState(false),
    timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function save(path: string, body?: object) {
    const value = await mutate(path, body);
    setSaved(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(false), 3200);
    return value;
  }
  const Page = pages[view];
  return (
    <div
      className={"adm" + (compact ? " adm-compact" : "")}
      data-testid={"admin-" + view}
    >
      <Page state={state} lang={lang} mutate={save} compact={compact} />
      {saved && (
        <div className="adm-toast">
          <Notice text={translator(lang)("saved")} />
        </div>
      )}
    </div>
  );
}
