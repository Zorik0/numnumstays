"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BedDouble, Building2, FileText, Users } from "lucide-react";
import { fetchSummary, formatCount, StatTile, type Summary } from "./analytics";
import { useAdmin } from "./app";
import { errorMessage, supabase } from "./supabase";
import type { EnquiryRow } from "./types";
import { Card, ErrorNote, formatDateTime } from "./ui";

const shortcuts = [
  { href: "/admin/stays", icon: BedDouble, title: "Stays", text: "Add a stay, change its words and photos, or hide it" },
  { href: "/admin/pages", icon: FileText, title: "Page text", text: "Headings and paragraphs on the home, about and terms pages" },
  { href: "/admin/business", icon: Building2, title: "Business details", text: "Phone numbers, WhatsApp, address and check-in times" },
  { href: "/admin/team", icon: Users, title: "Team and email", text: "Invite someone to help, and choose who gets enquiry emails" },
];

type Recent = Pick<EnquiryRow, "id" | "name" | "stay_name" | "created_at">;

export function Overview() {
  const auth = useAdmin();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [stays, setStays] = useState<{ live: number; hidden: number } | null>(null);
  const [recent, setRecent] = useState<Recent[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSummary(7).then(setSummary, (loadError) => setError(errorMessage(loadError)));
    const db = supabase();
    db.from("nn_stays")
      .select("published, category_id")
      .then(({ data }) => {
        const rows = data ?? [];
        const live = rows.filter((row) => row.published && row.category_id).length;
        setStays({ live, hidden: rows.length - live });
      });
    db.from("nn_enquiries")
      .select("id, name, stay_name, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(4)
      .then(({ data }) => setRecent((data as Recent[]) ?? []));
  }, []);

  const firstName = auth.admin.name.split(" ")[0];

  return (
    <>
      <div className="pb-6 sm:pb-8">
        <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight">
          {firstName && firstName !== "NumNum" ? `Hello, ${firstName}` : "Overview"}
        </h1>
        <p className="mt-1.5 text-muted">The last 7 days, and the places you&apos;ll change things most.</p>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Visitors" value={summary?.current.visitors ?? 0} hint="Last 7 days" href="/admin/analytics" />
        <StatTile
          label="Booking taps"
          value={summary ? summary.current.whatsapp + summary.current.call : 0}
          hint="WhatsApp and call, last 7 days"
          href="/admin/analytics"
        />
        <StatTile label="New enquiries" value={auth.newEnquiries} hint="Waiting for a reply" href="/admin/enquiries" />
        <StatTile
          label="Stays on the site"
          value={stays?.live ?? 0}
          hint={stays && stays.hidden > 0 ? `${stays.hidden} hidden` : "None hidden"}
          href="/admin/stays"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <Card title="Change the site">
          <ul className="-my-2 divide-y divide-ink/[0.06]">
            {shortcuts.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="group flex items-center gap-4 py-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04]">
                    <item.icon className="size-5 text-ink/70" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium group-hover:underline group-hover:underline-offset-4">{item.title}</span>
                    <span className="block text-sm text-muted">{item.text}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-ink/40 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card
            title="New enquiries"
            actions={
              <Link href="/admin/enquiries" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
                See all
              </Link>
            }
          >
            {recent === null ? (
              <p className="text-sm text-muted">Loading</p>
            ) : recent.length === 0 ? (
              <p className="text-sm text-muted">Nothing waiting. New ones also arrive by email.</p>
            ) : (
              <ul className="-my-1.5 divide-y divide-ink/[0.06]">
                {recent.map((row) => (
                  <li key={row.id} className="py-2.5">
                    <p className="font-medium">{row.name}</p>
                    <p className="text-sm text-muted">
                      {row.stay_name || "General enquiry"} · {formatDateTime(row.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="How saving works">
            <ul className="space-y-3 text-[0.9375rem] text-ink/80">
              <li>Saved changes show on the site within a few seconds. Reload the page to see them.</li>
              <li>Photos are made smaller on your device before they upload, so big phone photos are fine.</li>
              <li>A hidden stay keeps its photos and words. Switch it back on whenever you like.</li>
            </ul>
          </Card>
          {summary && summary.current.views > 0 ? (
            <p className="text-sm text-muted">
              {formatCount(summary.current.views)} page views this week.{" "}
              <Link href="/admin/analytics" className="text-ink underline underline-offset-4">
                See analytics
              </Link>
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
