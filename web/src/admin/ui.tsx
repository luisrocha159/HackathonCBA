import { apiMessage } from "../errors";
import { useAdminStatus } from "./settings";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { translator, type Language } from "./messages";

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="adm-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="adm-buttons">{children}</div>}
    </header>
  );
}
export function Section({
  title,
  subtitle,
  tools,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  tools?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"adm-section " + className}>
      <header className="adm-section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {tools}
      </header>
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="adm-empty">{children}</p>;
}

export function DataTable({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="adm-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className="adm-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Modal({
  title,
  help,
  submitLabel,
  lang,
  onClose,
  onSubmit,
  children,
  danger = false,
  submitDisabled = false,
  notifySaved = true,
}: {
  title: string;
  help: string;
  submitLabel: string;
  lang: Language;
  onClose: () => void;
  onSubmit: (data: FormData) => Promise<void>;
  children?: ReactNode;
  danger?: boolean;
  submitDisabled?: boolean;
  notifySaved?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { offline, saved } = useAdminStatus();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const t = translator(lang);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (offline || submitDisabled || lock.current) return;
    const data = new FormData(e.currentTarget);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await onSubmit(data);
      if (notifySaved) saved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failure"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <dialog
      className="adm-dialog"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="adm-dialog-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="ui-button ui-icon"
            aria-label={t("cancel")}
            onClick={onClose}
            disabled={busy}
          >
            <X size={19} />
          </button>
        </div>
        <p>{help}</p>
        {children}
        {offline && <p className="adm-info">{t("offlineWrite")}</p>}
        {error && (
          <p className="adm-error" role="alert">
            <CircleAlert size={16} />
            {apiMessage(error, lang)}
          </p>
        )}
        <div className="adm-dialog-actions">
          <button
            className="ui-button"
            type="button"
            onClick={onClose}
            disabled={busy}
          >
            {t("cancel")}
          </button>
          <button
            className={danger ? "ui-button ui-danger" : "ui-button ui-primary"}
            aria-busy={busy}
            disabled={offline || submitDisabled || busy}
            type="submit"
          >
            {busy ? t("load") : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
export function ReasonField({
  lang,
  optional = false,
}: { lang: Language; optional?: boolean }) {
  return (
    <label className="adm-field">
      {translator(lang)(optional ? "optionalReason" : "reason")}
      <textarea
        name="reason"
        required={!optional}
        minLength={3}
        maxLength={500}
        rows={3}
      />
    </label>
  );
}
export function Notice({
  text,
  error = false,
}: {
  text: string;
  error?: boolean;
}) {
  return (
    <div
      className={"adm-notice" + (error ? " is-error" : "")}
      role={error ? "alert" : "status"}
    >
      {error ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />} {text}
    </div>
  );
}
