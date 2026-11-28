import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  ChefHat,
  CookingPot,
  CupSoda,
  Delete,
  LockKeyhole,
  MapPin,
  ReceiptText,
  Store,
  X,
} from "lucide-react";
import { Poster } from "./Poster";
import { messages } from "./messages";
import type { Lang, Role } from "./types";
export const roleIcons = {
  admin: Store,
  caja: ReceiptText,
  cocina: ChefHat,
  barra: CupSoda,
};
const pins = { admin: "1234", caja: "1111", cocina: "2222", barra: "3333" };
export function Brand({ lang }: { lang: Lang }) {
  return (
    <div className="wordmark">
      <span>
        <CookingPot size={26} />
      </span>
      <div>
        El Valle<small>{messages[lang].brand}</small>
      </div>
    </div>
  );
}
export function Languages({
  lang,
  setLang,
}: {
  lang: Lang;
  setLang: (v: Lang) => void;
}) {
  return (
    <div className="languages" aria-label={messages[lang].language}>
      {(["es", "en"] as const).map((l) => (
        <button
          className="ui-button ui-segment"
          key={l}
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
export function Login({
  lang,
  setLang,
  login,
  offline,
}: {
  lang: Lang;
  setLang: (v: Lang) => void;
  offline: boolean;
  login: (r: Role, p: string) => Promise<void>;
}) {
  const m = messages[lang],
    [role, setRole] = useState<Role | null>(null),
    [pin, setPin] = useState(""),
    [error, setError] = useState<"badPin" | "offline" | "">(""),
    [busy, setBusy] = useState(false);
  async function submit() {
    if (!role || busy || !pin) return;
    setBusy(true);
    try {
      await login(role, pin);
    } catch (e) {
      setError(
        offline || !navigator.onLine || e instanceof TypeError
          ? "offline"
          : "badPin",
      );
      setPin("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="entry">
      <header>
        <Brand lang={lang} />
        <Languages {...{ lang, setLang }} />
      </header>
      <div className="entry-layout">
        <div className="sign">
          <div className="sign-name">
            Silpanchería<strong>El Valle</strong>
          </div>
          <Poster />
          <div className="sign-place">
            <MapPin size={17} />
            {m.place}
          </div>
        </div>
        <section className="stations">
          <h1>{m.login}</h1>
          <p>{m.intro}</p>
          <Dialog.Root
            open={!!role}
            onOpenChange={(open) => {
              if (!open) setRole(null);
            }}
          >
            <div className="station-grid">
              {(["caja", "cocina", "barra", "admin"] as Role[]).map((r) => {
                const Icon = roleIcons[r];
                return (
                  <Dialog.Trigger asChild key={r}>
                    <button
                      className={"ui-button station s-" + r}
                      data-role={r}
                      onClick={() => {
                        setPin("");
                        setError("");
                        setRole(r);
                      }}
                    >
                      <span className="station-symbol">
                        <Icon size={30} />
                      </span>
                      <span>
                        <strong>{m[r]}</strong>
                        <small>{m[(r + "Hint") as "adminHint"]}</small>
                      </span>
                      <ArrowUpRight className="station-arrow" size={19} />
                    </button>
                  </Dialog.Trigger>
                );
              })}
            </div>
            <Dialog.Portal>
              <div aria-hidden="true" className="shade" />
              <Dialog.Content className="pin-dialog">
                <Dialog.Close className="ui-button ui-icon x" aria-label={m.close}>
                  <X />
                </Dialog.Close>
                <LockKeyhole />
                <Dialog.Title>{role && m[role]}</Dialog.Title>
                <Dialog.Description>
                  {m.demoPin} · {role && pins[role]}
                </Dialog.Description>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                >
                  <label>
                    {m.pin}
                    <input
                      autoFocus
                      name="pin"
                      type="password"
                      autoComplete="off"
                      inputMode="numeric"
                      maxLength={100}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                    />
                  </label>
                  <div className="keypad">
                    {"123456789".split("").map((n) => (
                      <button
                        className="ui-button"
                        type="button"
                        key={n}
                        onClick={() => setPin((p) => p + n)}
                      >
                        {n}
                      </button>
                    ))}
                    <span />
                    <button
                      className="ui-button"
                      type="button"
                      onClick={() => setPin((p) => p + "0")}
                    >
                      0
                    </button>
                    <button
                      className="ui-button ui-icon"
                      type="button"
                      aria-label={m.erase}
                      onClick={() => setPin((p) => p.slice(0, -1))}
                    >
                      <Delete />
                    </button>
                  </div>
                  {error && <p role="alert">{m[error]}</p>}
                  <button
                    className="ui-button ui-primary ui-full"
                    type="submit"
                    aria-busy={busy}
                    disabled={!pin || busy || offline}
                  >
                    {m.enter}
                  </button>
                </form>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </section>
      </div>
    </main>
  );
}
