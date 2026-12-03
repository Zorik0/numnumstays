"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Mail, Phone, RotateCcw, Trash2 } from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { cn } from "@/lib/cn";
import { useAuth } from "./app";
import { errorMessage, supabase } from "./supabase";
import type { EnquiryRow } from "./types";
import { btn, EmptyState, ErrorNote, formatDate, formatDateTime, LoadingBlock, PageHeader, useConfirm, useNotice } from "./ui";

type Filter = "new" | "done" | "all";

/** A WhatsApp chat link for a number typed by a guest. Ten-digit numbers are taken as Indian. */
function guestWhatsapp(phone: string, text: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}

function nights(checkIn: string, checkOut: string) {
  const days = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);
  return days > 0 ? `${days} ${days === 1 ? "night" : "nights"}` : "";
}

export function Enquiries() {
  const auth = useAuth();
  const notice = useNotice();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<Filter>("new");
  const [rows, setRows] = useState<EnquiryRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback((which: Filter) => {
    let query = supabase()
      .from("nn_enquiries")
      .select("id, created_at, stay_id, stay_name, name, phone, email, check_in, check_out, guests, message, status, email_sent")
      .order("created_at", { ascending: false })
      .limit(200);
    if (which !== "all") query = query.eq("status", which);
    return query.then(({ data, error: loadError }) => {
      if (loadError) return setError(errorMessage(loadError));
      setRows(data as EnquiryRow[]);
    });
  }, []);

  useEffect(() => {
    load(filter);
  }, [filter, load]);

  const { setNewEnquiries } = auth;
  async function recount() {
    const { count } = await supabase().from("nn_enquiries").select("id", { count: "exact", head: true }).eq("status", "new");
    setNewEnquiries(count ?? 0);
  }

  async function setStatus(row: EnquiryRow, status: EnquiryRow["status"]) {
    const { error: updateError } = await supabase().from("nn_enquiries").update({ status }).eq("id", row.id);
    if (updateError) return notice(errorMessage(updateError), "error");
    setRows((list) =>
      (list ?? [])
        .map((item) => (item.id === row.id ? { ...item, status } : item))
        .filter((item) => filter === "all" || item.status === filter),
    );
    notice(status === "done" ? `Marked ${row.name}'s enquiry as done` : "Moved back to new");
    recount();
  }

  async function remove(row: EnquiryRow) {
    const ok = await confirm({
      title: `Delete ${row.name}'s enquiry?`,
      body: "Their details are removed for good.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const { error: deleteError } = await supabase().from("nn_enquiries").delete().eq("id", row.id);
    if (deleteError) return notice(errorMessage(deleteError), "error");
    setRows((list) => (list ?? []).filter((item) => item.id !== row.id));
    notice("Enquiry deleted");
    recount();
  }

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Sent from the enquiry form on the site. Each one is also emailed to the addresses in Team and email."
      />
      <div role="tablist" aria-label="Show" className="mb-6 flex gap-1">
        {(
          [
            ["new", "New"],
            ["done", "Done"],
            ["all", "All"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => {
              if (filter === key) return;
              setRows(null);
              setFilter(key);
            }}
            className={cn(
              "h-9 rounded-lg px-3.5 text-[0.9375rem] transition-colors",
              filter === key ? "bg-ink text-white" : "text-ink/70 hover:bg-ink/[0.05] hover:text-ink",
            )}
          >
            {label}
            {key === "new" && auth.newEnquiries > 0 ? (
              <span className="ml-1.5 tabular-nums opacity-70">{auth.newEnquiries}</span>
            ) : null}
          </button>
        ))}
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {!rows && !error ? <LoadingBlock /> : null}
      {rows && rows.length === 0 ? (
        <EmptyState title={filter === "new" ? "No new enquiries" : "Nothing here"}>
          {filter === "new" ? "When a guest sends the form on the site, it shows up here and in your email." : null}
        </EmptyState>
      ) : null}

      {rows && rows.length > 0 ? (
        <ul className="space-y-3">
          {rows.map((row) => {
            const reply = `Hi ${row.name.split(" ")[0]}, thanks for your enquiry${row.stay_name ? ` about ${row.stay_name}` : ""} at NumNum Stays.`;
            const whatsapp = row.phone ? guestWhatsapp(row.phone, reply) : null;
            return (
              <li key={row.id} className="rounded-2xl border border-ink/[0.08] bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-lg font-medium">{row.name}</span>
                      <span className="text-sm text-muted">{row.stay_name || "General enquiry"}</span>
                      {row.status === "new" ? (
                        <span className="text-xs font-medium text-[#8a5a00]">New</span>
                      ) : null}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-muted">Check-in</dt>
                        <dd className="tabular-nums">{row.check_in ? formatDate(row.check_in) : "Not given"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">Checkout</dt>
                        <dd className="tabular-nums">
                          {row.check_out ? formatDate(row.check_out) : "Not given"}
                          {row.check_in && row.check_out ? (
                            <span className="text-muted"> · {nights(row.check_in, row.check_out)}</span>
                          ) : null}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Guests</dt>
                        <dd className="tabular-nums">{row.guests ?? "Not given"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">Received</dt>
                        <dd className="tabular-nums">{formatDateTime(row.created_at)}</dd>
                      </div>
                    </dl>
                    {row.message ? (
                      <p className="mt-4 whitespace-pre-line rounded-lg bg-ink/[0.03] px-4 py-3 text-[0.9375rem]">
                        {row.message}
                      </p>
                    ) : null}
                    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                      {row.phone ? (
                        <a href={`tel:${row.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 tabular-nums underline-offset-4 hover:underline">
                          <Phone className="size-4 text-muted" aria-hidden="true" />
                          {row.phone}
                        </a>
                      ) : null}
                      {row.email ? (
                        <a
                          href={`mailto:${row.email}?subject=${encodeURIComponent("Your NumNum Stays enquiry")}&body=${encodeURIComponent(`${reply}\n\n`)}`}
                          className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
                        >
                          <Mail className="size-4 text-muted" aria-hidden="true" />
                          {row.email}
                        </a>
                      ) : null}
                      {!row.email_sent ? <span className="text-muted">The email alert for this one didn&apos;t send</span> : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {whatsapp ? (
                      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={btn.secondary}>
                        <BrandIcon name="whatsapp" className="size-4" />
                        Reply on WhatsApp
                      </a>
                    ) : null}
                    {row.status === "new" ? (
                      <button type="button" className={btn.secondary} onClick={() => setStatus(row, "done")}>
                        <Check className="size-4" aria-hidden="true" />
                        Mark done
                      </button>
                    ) : (
                      <button type="button" className={btn.quiet} onClick={() => setStatus(row, "new")}>
                        <RotateCcw className="size-4" aria-hidden="true" />
                        Mark new
                      </button>
                    )}
                    <button
                      type="button"
                      className={btn.iconDanger}
                      onClick={() => remove(row)}
                      aria-label={`Delete ${row.name}'s enquiry`}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}
