"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";
import { button } from "./ui";

type EnquiryStay = { id: string; name: string; guests: number };

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

const field =
  "mt-1.5 block w-full rounded-lg border border-ink/15 bg-white px-3.5 py-3 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none";
const label = "block text-sm font-medium text-ink";

function today() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

/**
 * A button that opens a short enquiry form. Enquiries are saved for the admin
 * portal and emailed to the owners, so guests who'd rather not use WhatsApp can
 * still ask about dates.
 */
export function EnquiryButton({
  stay,
  className,
  children = "Send an enquiry",
}: {
  stay?: EnquiryStay;
  className?: string;
  children?: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openedAt = useRef(0);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [checkIn, setCheckIn] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => document.documentElement.style.removeProperty("overflow");
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  function open() {
    openedAt.current = Date.now();
    if (status.kind !== "sending") setStatus({ kind: "idle" });
    document.documentElement.style.overflow = "hidden";
    dialogRef.current?.showModal();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    if (!value("phone") && !value("email")) {
      setStatus({ kind: "error", message: "Add a phone number or an email address, so we can reply." });
      return;
    }
    if (value("check_in") && value("check_out") && value("check_out") <= value("check_in")) {
      setStatus({ kind: "error", message: "Checkout needs to be after check-in." });
      return;
    }
    setStatus({ kind: "sending" });
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/nn-enquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
        body: JSON.stringify({
          stayId: stay?.id ?? null,
          name: value("name"),
          phone: value("phone"),
          email: value("email"),
          checkIn: value("check_in") || null,
          checkOut: value("check_out") || null,
          guests: value("guests") ? Number(value("guests")) : null,
          message: value("message"),
          website: value("website"),
          elapsed: Date.now() - openedAt.current,
          page: window.location.pathname,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Something went wrong. Please try again, or message us on WhatsApp.");
      setStatus({ kind: "sent" });
    } catch (error) {
      setStatus({
        kind: "error",
        message:
          error instanceof Error && error.name !== "TypeError"
            ? error.message
            : "We couldn't send that. Check your connection and try again, or message us on WhatsApp.",
      });
    }
  }

  const title = stay ? `Enquire about ${stay.name}` : "Send an enquiry";

  return (
    <>
      <button type="button" onClick={open} className={className}>
        {children}
      </button>
      <dialog
        ref={dialogRef}
        aria-label={title}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-paper p-0 text-ink backdrop:bg-ink/60"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-8 sm:pt-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
            <p className="mt-1.5 text-muted">We&apos;ll reply with availability, usually the same day.</p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            className="-mr-2 -mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {status.kind === "sent" ? (
          <div className="px-6 pb-8 pt-6 sm:px-8">
            <p className="rounded-xl bg-lilac p-5 text-lead">
              Thanks, we&apos;ve got your enquiry. We&apos;ll get back to you soon on WhatsApp, by phone or by email.
            </p>
            <button type="button" onClick={() => dialogRef.current?.close()} className={cn(button.ink, "mt-6")}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4 px-6 pb-6 pt-6 sm:grid-cols-2 sm:px-8 sm:pb-8">
            <div className="sm:col-span-2">
              <label htmlFor="enquiry-name" className={label}>
                Your name
              </label>
              <input id="enquiry-name" name="name" required maxLength={80} autoComplete="name" className={field} />
            </div>
            <div>
              <label htmlFor="enquiry-phone" className={label}>
                Phone or WhatsApp
              </label>
              <input
                id="enquiry-phone"
                name="phone"
                type="tel"
                maxLength={30}
                autoComplete="tel"
                inputMode="tel"
                className={field}
              />
            </div>
            <div>
              <label htmlFor="enquiry-email" className={label}>
                Email
              </label>
              <input id="enquiry-email" name="email" type="email" maxLength={120} autoComplete="email" className={field} />
            </div>
            <div>
              <label htmlFor="enquiry-in" className={label}>
                Check-in
              </label>
              <input
                id="enquiry-in"
                name="check_in"
                type="date"
                min={today()}
                value={checkIn}
                onChange={(event) => setCheckIn(event.target.value)}
                className={field}
              />
            </div>
            <div>
              <label htmlFor="enquiry-out" className={label}>
                Checkout
              </label>
              <input id="enquiry-out" name="check_out" type="date" min={checkIn || today()} className={field} />
            </div>
            <div>
              <label htmlFor="enquiry-guests" className={label}>
                Guests
              </label>
              <input
                id="enquiry-guests"
                name="guests"
                type="number"
                min={1}
                max={stay?.guests ?? 50}
                inputMode="numeric"
                className={field}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="enquiry-message" className={label}>
                Anything else <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea id="enquiry-message" name="message" rows={3} maxLength={2000} className={cn(field, "resize-y")} />
            </div>
            {/* Left empty by people; bots that fill every field get turned away. */}
            <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
              <label htmlFor="enquiry-website">Website</label>
              <input id="enquiry-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            {status.kind === "error" ? (
              <p role="alert" className="rounded-lg bg-[#fdecea] px-4 py-3 text-sm text-[#8a1c12] sm:col-span-2">
                {status.message}
              </p>
            ) : null}
            <div className="sm:col-span-2">
              <button type="submit" disabled={status.kind === "sending"} className={cn(button.primary, "w-full disabled:opacity-60")}>
                <Mail className="size-4" aria-hidden="true" />
                {status.kind === "sending" ? "Sending" : "Send enquiry"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
