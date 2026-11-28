import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCheck,
  ChefHat,
  Clock3,
  CupSoda,
  ListChecks,
  ShoppingBag,
  Timer,
  Utensils,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  boliviaTime,
  copy,
  destination,
  productName,
  spokenTicket,
  stationStates,
  statusName,
  type Language,
} from "./copy";
import type { OperationProps, Ticket } from "./shared";

const READY_VISIBLE_MS = 60_000;

// Centro de mando comparte el sintetizador entre Cocina y Barra.
let speechQueue = Promise.resolve();

function announceTicket(
  ticket: Ticket,
  lang: Language,
  station: string,
  signal: AbortSignal,
  chime: () => void,
) {
  speechQueue = speechQueue.then(() => {
    if (signal.aborted) return;
    const synthesis = window.speechSynthesis;
    const locale = lang === "es" ? "es-BO" : "en-US";
    const local = synthesis?.getVoices().filter(
      (voice) => voice.localService && voice.lang.toLowerCase().split("-")[0] === lang,
    );
    const voice = local?.find((voice) => voice.lang === locale) ?? local?.[0];
    if (!voice || !window.SpeechSynthesisUtterance) {
      chime();
      return;
    }
    const t = copy[lang], words = spokenTicket[lang];
    const items = ticket.items.map(({ quantity, ...item }) =>
      `${productName(t, item)}, ${quantity} ${quantity === 1 ? words.unit : words.units}`,
    );
    const utterance = new SpeechSynthesisUtterance(
      [`${words.order} ${ticket.shiftNumber ?? ticket.orderId}`, station, destination(t, ticket), ...items].join(". ") + ".",
    );
    utterance.voice = voice;
    utterance.lang = voice.lang;
    return new Promise<void>((resolve) => {
      function done() {
        signal.removeEventListener("abort", cancel);
        resolve();
      }
      function cancel() {
        synthesis.cancel();
        done();
      }
      function failed() {
        if (!signal.aborted) chime();
        done();
      }
      utterance.onend = done;
      utterance.onerror = failed;
      signal.addEventListener("abort", cancel, { once: true });
      try {
        synthesis.speak(utterance);
      } catch {
        failed();
      }
    });
  });
}

function playChime(context: AudioContext | null) {
  if (context?.state !== "running") return;
  const osc = context.createOscillator(),
    gain = context.createGain(),
    start = context.currentTime;
  osc.type = "sine";
  osc.frequency.setValueAtTime(660, start);
  osc.frequency.setValueAtTime(825, start + 0.09);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.055, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(start);
  osc.stop(start + 0.22);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

function useArrivals(tickets: Ticket[], area: string, lang: Language) {
  const previous = useRef<{ area: string; ids: Set<string> } | null>(null),
    audio = useRef<AudioContext | null>(null),
    speech = useRef<AbortController | null>(null);
  const [recent, setRecent] = useState<number[]>([]),
    [sound, setSound] = useState(true);
  const [audioError, setAudioError] = useState(false),
    t = copy[lang];
  function arm() {
    window.speechSynthesis?.getVoices();
    if (!window.AudioContext) return;
    audio.current ??= new AudioContext();
    if (audio.current.state === "suspended")
      void audio.current.resume().catch(() => setAudioError(true));
  }
  useEffect(() => {
    if (sound) {
      window.addEventListener("pointerdown", arm, { once: true });
      window.addEventListener("keydown", arm, { once: true });
      return () => {
        window.removeEventListener("pointerdown", arm);
        window.removeEventListener("keydown", arm);
      };
    }
  }, [sound]);
  useEffect(
    () => () => {
      if (audio.current && audio.current.state !== "closed")
        void audio.current.close();
      audio.current = null;
    },
    [],
  );
  useEffect(() => {
    const controller = new AbortController();
    speech.current = controller;
    return () => controller.abort();
  }, [area, lang, sound]);
  useEffect(() => {
    const id = (ticket: Ticket) => ticket.id + "@" + ticket.receivedAt;
    const last = previous.current;
    previous.current = { area, ids: new Set(tickets.map(id)) };
    if (!last || last.area !== area) {
      setRecent([]);
      return;
    }
    const added = tickets.filter(
      (ticket) => ticket.status === "Pendiente" && !last.ids.has(id(ticket)),
    );
    if (!added.length) return;
    setRecent(added.map((ticket) => ticket.id));
    const signal = speech.current?.signal;
    if (!sound || !signal) return;
    // Navegadores con reproducción automática restringida habilitan el audio al tocar la pantalla.
    if (!audio.current && navigator.userActivation?.hasBeenActive) arm();
    const station = area === "Cocina" ? t.kitchen : t.bar;
    added.sort((a, b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt) || a.id - b.id);
    for (const ticket of added) {
      announceTicket(ticket, lang, station, signal, () => playChime(audio.current));
    }
  }, [tickets, area, lang, sound, t]);
  useEffect(() => {
    if (!recent.length) return;
    const timer = window.setTimeout(() => setRecent([]), 6000);
    return () => window.clearTimeout(timer);
  }, [recent]);
  function toggle() {
    setAudioError(false);
    if (!sound) arm();
    setSound(!sound);
  }
  return {
    recent,
    sound,
    toggle,
    notice: audioError
      ? t.audioBlocked
      : recent.length === 1
        ? t.incoming
        : recent.length
          ? t.incomingMany
          : "",
  };
}

function TimerBadge({
  ticket,
  now,
  label,
}: {
  ticket: Ticket;
  now: number;
  label: string;
}) {
  const until = ticket.status === "Listo" ? Date.parse(ticket.updatedAt) : now;
  const seconds = Math.max(
    0,
    Math.floor((until - Date.parse(ticket.receivedAt)) / 1000),
  );
  const time =
    Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0") +
    ":" +
    (seconds % 60).toString().padStart(2, "0");
  return (
    <span
      className={
        "ops-timer " +
        (seconds < 300 ? "good" : seconds < 600 ? "warn" : "late")
      }
      aria-label={label + " " + time}
    >
      <Timer size={15} />
      {time}
    </span>
  );
}
function KitchenTicket({
  ticket,
  lang,
  now,
  fresh,
  busy,
  offline,
  advance,
}: {
  ticket: Ticket;
  lang: Language;
  now: number;
  fresh: boolean;
  busy: boolean;
  offline: boolean;
  advance: () => void;
}) {
  const t = copy[lang],
    isReady = ticket.status === "Listo";
  return (
    <article
      className={"ops-k-ticket" + (fresh ? " ops-arrived" : "")}
      data-testid={"ticket-" + ticket.area + "-" + ticket.orderId}
    >
      <div className="ops-k-meta">
        <span>
          {t.order} <b>#{ticket.shiftNumber ?? ticket.orderId}</b>
        </span>
        <TimerBadge ticket={ticket} now={now} label={t.elapsed} />
      </div>
      <h3>
        {ticket.mode === "mesa" ? <Utensils /> : <ShoppingBag />}
        {destination(t, ticket)}
      </h3>
      <ul>
        {ticket.items.map((item) => (
          <li key={item.productId}>
            <b>{item.quantity}×</b>
            <span>{productName(t, item)}</span>
          </li>
        ))}
      </ul>
      <div className="ops-k-arrival">
        <Clock3 size={13} />
        {t.arrival}{" "}
        <time dateTime={ticket.receivedAt}>
          {boliviaTime(ticket.receivedAt, lang)}
        </time>
      </div>
      {isReady ? (
        <div className="ops-waiting">
          <CheckCheck size={17} />
          {t.ready}
        </div>
      ) : (
        <button
          className="ui-button ui-primary ui-ticket"
          aria-busy={busy}
          disabled={busy || offline}
          data-testid={"advance-" + ticket.area + "-" + ticket.orderId}
          onClick={advance}
        >
          {ticket.status === "Pendiente" ? t.start : t.markReady}
          {ticket.status === "Pendiente" ? (
            <ArrowRight size={18} />
          ) : (
            <Check size={18} />
          )}
        </button>
      )}
    </article>
  );
}
export function Kitchen({
  state,
  lang,
  actions,
  offline,
  compact = false,
  area,
}: OperationProps & { area: "Cocina" | "Barra" }) {
  const t = copy[lang],
    kitchen = area === "Cocina",
    name = kitchen ? t.kitchen : t.bar;
  const [now, setNow] = useState(Date.now),
    [selected, setSelected] = useState("all"),
    [message, setMessage] = useState("");
  const lock = useRef(new Set<number>()),
    [busy, setBusy] = useState<number[]>([]);
  const stationTickets = useMemo(() => {
    const eligible = new Set(
      state.orders
        .filter(
          (o) => !o.historical && o.status !== "Cancelado",
        )
        .map((o) => o.id),
    );
    return state.tickets.filter(
      (tk) =>
        tk.area === area &&
        eligible.has(tk.orderId) &&
        stationStates.some((status) => status === tk.status),
    );
  }, [state.orders, state.tickets, area]);
  const { recent, sound, toggle, notice } = useArrivals(stationTickets, area, lang);
  const tickets = stationTickets.filter(
    (ticket) =>
      ticket.status !== "Listo" || now - Date.parse(ticket.updatedAt) < READY_VISIBLE_MS,
  );
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    setSelected("all");
    setMessage("");
  }, [area, lang]);
  useEffect(() => {
    if (message) {
      const id = window.setTimeout(() => setMessage(""), 5500);
      return () => window.clearTimeout(id);
    }
  }, [message]);
  async function advance(ticket: Ticket) {
    if (offline || lock.current.has(ticket.id)) return;
    lock.current.add(ticket.id);
    setBusy(Array.from(lock.current));
    try {
      const result = await actions.avanzarComanda({
        id: ticket.id,
        status: ticket.status === "Pendiente" ? "En preparación" : "Listo",
      });
      if (result) setMessage(t.readyAlert + " #" + (ticket.shiftNumber ?? ticket.orderId));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.loadingError);
    } finally {
      lock.current.delete(ticket.id);
      setBusy(Array.from(lock.current));
    }
  }
  return (
    <section
      className={"ops-root ops-kds" + (compact ? " ops-compact" : "")}
      data-testid={"kds-" + area}
    >
      <header className="ops-k-head">
        <div className="ops-k-title">
          <span>{kitchen ? <ChefHat size={25} /> : <CupSoda size={25} />}</span>
          <div>
            <h1>{name}</h1>
            {!compact && <p>{kitchen ? t.kitchenIntro : t.barIntro}</p>}
          </div>
        </div>
        {compact && (
          <div className="ops-compact-status" role="status">
            {(notice || message) && (
              <>
                <BellRing size={14} />
                {notice || message}
              </>
            )}
          </div>
        )}
        {compact && (
          <select
            className="ops-station-filter"
            aria-label={name}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {["all", ...stationStates].map((s) => (
              <option key={s} value={s}>
                {s === "all"
                  ? t.allTickets + " (" + tickets.length + ")"
                  : statusName(t, s)}
              </option>
            ))}
          </select>
        )}
        <button
          className="ui-button ui-icon ui-segment"
          aria-pressed={sound}
          aria-label={sound ? t.soundOn : t.soundOff}
          title={sound ? t.soundOn : t.soundOff}
          onClick={toggle}
        >
          {sound ? <Volume2 size={21} /> : <VolumeX size={21} />}
        </button>
      </header>
      {!compact && (
        <>
          <div className="ops-k-toolbar">
            <div className="ops-k-filters" role="group" aria-label={name}>
              {["all", ...stationStates].map((s) => (
                <button
                  className="ui-button ui-segment"
                  key={s}
                  aria-pressed={s === selected}
                  onClick={() => setSelected(s)}
                >
                  {s === "all" ? t.allTickets : statusName(t, s)}
                  {s === "all" && <b>{tickets.length}</b>}
                </button>
              ))}
            </div>
          </div>
          <div className="ops-k-notice" role="status">
            {(notice || message) && (
              <>
                <BellRing size={15} />
                {notice || message}
              </>
            )}
          </div>
        </>
      )}
      <div
        className={"ops-kanban" + (selected === "all" ? "" : " ops-one-col")}
      >
        {stationStates.map((status, index) => {
          if (selected !== "all" && selected !== status) return null;
          const list = tickets.filter((ticket) => ticket.status === status);
          const EmptyIcon = [Clock3, ChefHat, ListChecks][index];
          return (
            <section key={status} className={"ops-lane ops-lane-" + index}>
              <header>
                <i />
                <h2>{statusName(t, status)}</h2>
                <b>{list.length}</b>
              </header>
              {list.map((ticket) => (
                <KitchenTicket
                  key={ticket.id}
                  ticket={ticket}
                  now={now}
                  lang={lang}
                  fresh={recent.includes(ticket.id)}
                  busy={busy.includes(ticket.id)}
                  offline={offline}
                  advance={() => void advance(ticket)}
                />
              ))}
              {!list.length && (
                <div className="ops-lane-empty">
                  <EmptyIcon size={24} />
                  <p>{[t.emptyPending, t.emptyWorking, t.emptyReady][index]}</p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
