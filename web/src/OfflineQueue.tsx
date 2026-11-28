import { useState } from "react";
import { AlertCircle, Clock3 } from "lucide-react";
import type { QueuedOrder } from "./data/local";
import { apiMessage } from "./errors";
import { strings, dateLabel } from "./i18n";
import type { Lang } from "./types";
import { destination, productName } from "./operations/copy";
export function OfflineQueue({
  queue,
  lang,
  offline,
  decide,
}: {
  queue: QueuedOrder[];
  lang: Lang;
  offline: boolean;
  decide: (row: QueuedOrder, choice: "retry" | "discard") => Promise<void>;
}) {
  const { app: t, ops } = strings(lang),
    [pending, setPending] = useState<{ key: string; choice: "retry" | "discard" } | null>(null),
    [error, setError] = useState("");
  const busy = pending !== null;
  async function act(row: QueuedOrder, choice: "retry" | "discard") {
    if (busy || (choice === "discard" && !window.confirm(t.queueConfirm)))
      return;
    setPending({ key: row.key, choice });
    setError("");
    try {
      await decide(row, choice);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  }
  if (!queue.length) return null;
  return (
    <section
      className="local-queue"
      data-testid="order-queue"
      aria-live="polite"
    >
      <h2>
        {t.queueTitle} <span>{queue.length}</span>
      </h2>
      {queue.map((row) => (
        <article
          key={row.sequence}
          data-testid="queued-order"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <strong className="inline-flex items-center gap-2">
              {row.error ? <AlertCircle size={16} /> : <Clock3 size={16} />}{" "}
              {row.error ? t.queueReview : t.queuePending}
            </strong>
            <span>
              {destination(ops, row.body)} ·{" "}
              {dateLabel(lang, new Date(row.createdAt).toISOString(), true)}
            </span>
            <p>
              {row.body.items
                .map(
                  (line) =>
                    line.quantity +
                    " × " +
                    productName(ops, { ...line, name: line.productId }),
                )
                .join(" · ")}
            </p>
            {row.error && <p role="alert">{apiMessage(row.error, lang)}</p>}
          </div>
          {row.error && (
            <div className="local-queue-actions flex flex-wrap items-center gap-2">
              <button
                className="ui-button"
                onClick={() => void act(row, "retry")}
                aria-busy={pending?.key === row.key && pending.choice === "retry"}
                disabled={busy || offline}
              >
                {t.queueRetry}
              </button>
              <button
                className="ui-button ui-danger"
                onClick={() => void act(row, "discard")}
                aria-busy={pending?.key === row.key && pending.choice === "discard"}
                disabled={busy}
              >
                {t.queueDiscard}
              </button>
            </div>
          )}
        </article>
      ))}
      {error && <p role="alert">{apiMessage(error, lang)}</p>}
    </section>
  );
}
