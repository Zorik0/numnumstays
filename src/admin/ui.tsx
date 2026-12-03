"use client";

import { createContext, use, useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";

// ── Buttons ────────────────────────────────────────────────────────────────

const iconBase =
  "inline-flex shrink-0 items-center justify-center rounded-lg text-ink/60 transition-colors hover:bg-ink/[0.06] disabled:pointer-events-none disabled:opacity-40";

const buttonBase =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-[0.9375rem] font-medium leading-none transition-colors select-none disabled:pointer-events-none disabled:opacity-50";

export const btn = {
  /** The one main action on a screen. */
  primary: `${buttonBase} bg-mustard text-ink hover:bg-mustard-deep`,
  secondary: `${buttonBase} border border-ink/15 bg-white text-ink hover:border-ink/30 hover:bg-ink/[0.02]`,
  quiet: `${buttonBase} text-ink/70 hover:bg-ink/[0.05] hover:text-ink`,
  danger: `${buttonBase} border border-[#e3c4bf] bg-white text-[#a0281b] hover:border-[#a0281b] hover:bg-[#fdf3f1]`,
  dangerSolid: `${buttonBase} bg-[#a0281b] text-white hover:bg-[#87200f]`,
  /** Smaller quiet button, for "Add a line" under lists. */
  quietSmall: `${buttonBase.replace("h-10", "h-9").replace("px-4", "px-3")} text-ink/70 hover:bg-ink/[0.05] hover:text-ink`,
  icon: `${iconBase} size-9 hover:text-ink`,
  iconSmall: `${iconBase} size-8 hover:text-ink`,
  iconDanger: `${iconBase} size-9 hover:text-[#a0281b]`,
  iconDangerSmall: `${iconBase} size-8 hover:text-[#a0281b]`,
};

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-4 animate-spin", className)} aria-hidden="true" />;
}

// ── Layout pieces ──────────────────────────────────────────────────────────

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between sm:pb-8">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className,
  id,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("rounded-2xl border border-ink/[0.08] bg-white", className)}>
      {title ? (
        <div className="flex flex-col gap-3 border-b border-ink/[0.06] px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-medium leading-snug">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/15 px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="mx-auto mt-1.5 max-w-md text-sm text-muted">{children}</div> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-16 text-muted" role="status">
      <Spinner />
      {label}
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-[#f0d3ce] bg-[#fdf3f1] px-4 py-3 text-sm text-[#8a1c12]">
      {children}
    </p>
  );
}

// ── Form fields ────────────────────────────────────────────────────────────

export const inputClass =
  "block w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-[0.9375rem] text-ink placeholder:text-ink/35 transition-colors hover:border-ink/25 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:bg-ink/[0.03] disabled:text-ink/50";

export function Field({
  label,
  hint,
  children,
  htmlFor,
  className,
  optional,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
        {optional ? <span className="font-normal text-ink/45"> (optional)</span> : null}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint ? <p className="mt-1.5 text-[0.8125rem] leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}

type TextFieldProps = {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: React.ReactNode;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  optional?: boolean;
  type?: "text" | "email" | "url" | "tel" | "password";
  autoComplete?: string;
  className?: string;
  prefix?: string;
  list?: string;
  disabled?: boolean;
};

export function TextField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  maxLength,
  required,
  optional,
  type = "text",
  autoComplete,
  className,
  prefix,
  list,
  disabled,
}: TextFieldProps) {
  const id = useId();
  const input = (
    <input
      id={id}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      required={required}
      autoComplete={autoComplete}
      list={list}
      disabled={disabled}
      className={cn(inputClass, "h-10", prefix && "rounded-l-none")}
    />
  );
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className} optional={optional}>
      {prefix ? (
        <div className="flex">
          <span className="flex h-10 items-center rounded-l-lg border border-r-0 border-ink/15 bg-ink/[0.03] px-3 text-[0.9375rem] text-muted">
            {prefix}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  hint,
  rows = 3,
  maxLength,
  optional,
  className,
  placeholder,
}: {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: React.ReactNode;
  rows?: number;
  maxLength?: number;
  optional?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className} optional={optional}>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(inputClass, "max-h-[28rem] resize-y leading-relaxed [field-sizing:content]")}
        style={{ minHeight: `calc(${rows * 1.625}em + 1.125rem)` }}
      />
      {maxLength && value.length > maxLength * 0.8 ? (
        <p className="mt-1 text-right text-xs tabular-nums text-muted">
          {value.length} / {maxLength}
        </p>
      ) : null}
    </Field>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number | "any";
  hint?: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className={cn(inputClass, "h-10 tabular-nums")}
      />
    </Field>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: {
  label: React.ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  hint?: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className={cn(inputClass, "h-10 pr-8")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** An on/off switch with its label beside it. */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
          checked ? "bg-ink" : "bg-ink/20",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block size-5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[1.125rem]" : "translate-x-0.5",
          )}
        />
      </button>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[0.9375rem] font-medium leading-6">{label}</span>
        {description ? <span className="block text-[0.8125rem] leading-snug text-muted">{description}</span> : null}
      </label>
    </div>
  );
}

/** A list of short lines (highlights, notes, terms) that can be added to, removed and reordered. */
export function ListEditor({
  label,
  hint,
  items,
  onChange,
  addLabel = "Add a line",
  placeholder,
  multiline = false,
  maxLength = 300,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  items: string[];
  onChange: (items: string[]) => void;
  addLabel?: string;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const focusLast = useRef(false);

  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    const fields = listRef.current?.querySelectorAll<HTMLElement>("input, textarea");
    fields?.[fields.length - 1]?.focus();
  }, [items.length]);

  function update(index: number, value: string) {
    onChange(items.map((item, i) => (i === index ? value : item)));
  }

  function move(index: number, delta: number) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onChange(next);
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">{label}</legend>
      {hint ? <p className="mt-0.5 text-[0.8125rem] text-muted">{hint}</p> : null}
      <ol ref={listRef} className="mt-2.5 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-1.5">
            <span className="mt-2.5 w-4 shrink-0 text-right text-xs tabular-nums text-ink/40 sm:w-5">{index + 1}</span>
            <textarea
              value={item}
              rows={multiline ? 2 : 1}
              maxLength={maxLength}
              placeholder={placeholder}
              aria-label={`Line ${index + 1}`}
              onChange={(event) => update(index, multiline ? event.target.value : event.target.value.replace(/\n/g, " "))}
              onKeyDown={(event) => {
                // In a one-line list, Enter starts the next line instead of breaking this one.
                if (!multiline && event.key === "Enter") {
                  event.preventDefault();
                  focusLast.current = true;
                  onChange([...items.slice(0, index + 1), "", ...items.slice(index + 1)]);
                }
              }}
              className={cn(
                inputClass,
                "min-w-0 flex-1 resize-none [field-sizing:content]",
                multiline ? "min-h-[4.5rem] leading-relaxed" : "min-h-10 leading-snug",
              )}
            />
            <div className="flex shrink-0 items-start">
              <div className="flex flex-col sm:flex-row">
                <button
                  type="button"
                  className="inline-flex h-5 w-7 items-center justify-center rounded-md text-ink/60 transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:size-9 sm:rounded-lg"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move line ${index + 1} up`}
                >
                  <ArrowUp className="size-3.5 sm:size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-5 w-7 items-center justify-center rounded-md text-ink/60 transition-colors hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-30 sm:size-9 sm:rounded-lg"
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move line ${index + 1} down`}
                >
                  <ArrowDown className="size-3.5 sm:size-4" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                className={btn.iconDanger}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                aria-label={`Remove line ${index + 1}`}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={cn(btn.quietSmall, "mt-2")}
        onClick={() => {
          focusLast.current = true;
          onChange([...items, ""]);
        }}
      >
        <Plus className="size-4" aria-hidden="true" />
        {addLabel}
      </button>
    </fieldset>
  );
}

// ── Save bar ───────────────────────────────────────────────────────────────

/** Sticks to the bottom of the screen while there are unsaved changes. */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  label = "Save changes",
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  label?: string;
}) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-4 mt-8 border-t border-ink/[0.08] bg-paper/95 px-4 py-3 backdrop-blur transition-opacity sm:-mx-8 sm:px-8",
        dirty || saving ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      aria-hidden={dirty || saving ? undefined : true}
    >
      <div className="flex items-center justify-end gap-3">
        <p className="mr-auto text-sm text-muted">{saving ? "Saving" : "You have unsaved changes"}</p>
        <button type="button" className={btn.quiet} onClick={onDiscard} disabled={saving}>
          Discard
        </button>
        <button type="button" className={btn.primary} onClick={onSave} disabled={saving}>
          {saving ? <Spinner /> : null}
          {label}
        </button>
      </div>
    </div>
  );
}

// ── Notices (toasts) ───────────────────────────────────────────────────────

type Notice = { id: number; message: string; kind: "ok" | "error" };

const NoticeContext = createContext<(message: string, kind?: Notice["kind"]) => void>(() => {});

export function useNotice() {
  return use(NoticeContext);
}

export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const nextId = useRef(1);

  const show = useCallback((message: string, kind: Notice["kind"] = "ok") => {
    const id = nextId.current++;
    setNotices((list) => [...list.slice(-2), { id, message, kind }]);
    setTimeout(() => setNotices((list) => list.filter((notice) => notice.id !== id)), kind === "error" ? 7000 : 4000);
  }, []);

  return (
    <NoticeContext value={show}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
        role="status"
        aria-live="polite"
      >
        {notices.map((notice) => (
          <p
            key={notice.id}
            className={cn(
              "pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)]",
              notice.kind === "error" ? "bg-[#8a1c12] text-white" : "bg-ink text-white",
            )}
          >
            {notice.message}
          </p>
        ))}
      </div>
    </NoticeContext>
  );
}

// ── Confirm dialog ─────────────────────────────────────────────────────────

type ConfirmOptions = {
  title: string;
  body?: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
};

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

export function useConfirm() {
  return use(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    setOptions(next);
    dialogRef.current?.showModal();
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function close(value: boolean) {
    resolver.current?.(value);
    resolver.current = null;
    dialogRef.current?.close();
  }

  return (
    <ConfirmContext value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        onClose={() => close(false)}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-ink backdrop:bg-ink/50"
      >
        {options ? (
          <div className="p-6">
            <h2 className="text-lg font-medium">{options.title}</h2>
            {options.body ? <div className="mt-2 text-[0.9375rem] text-muted">{options.body}</div> : null}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className={btn.secondary} onClick={() => close(false)} autoFocus>
                Cancel
              </button>
              <button
                type="button"
                className={options.danger ? btn.dangerSolid : btn.primary}
                onClick={() => close(true)}
              >
                {options.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </ConfirmContext>
  );
}

/** A small modal for short forms (add a stay, invite someone). */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={title}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-ink backdrop:bg-ink/50"
    >
      <div className="flex items-center justify-between gap-4 border-b border-ink/[0.06] px-6 py-4">
        <h2 className="text-lg font-medium">{title}</h2>
        <button type="button" className={btn.icon} onClick={onClose} aria-label="Close">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="p-6">{open ? children : null}</div>
    </dialog>
  );
}

/** "3 Dec, 4:05 pm" in Indian time, however the browser is set. */
export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

/** "3 Dec 2026". A plain date (2026-12-03) is shown as it is; a timestamp in Indian time. */
export function formatDate(value: string) {
  const plain = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: plain ? "UTC" : "Asia/Kolkata",
  }).format(new Date(plain ? `${value}T00:00:00Z` : value));
}
