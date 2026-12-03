"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";

type EventType = "view" | "whatsapp" | "call" | "airbnb" | "email" | "directions" | "instagram";

const endpoint = `${SUPABASE_URL}/rest/v1/rpc/nn_track?apikey=${encodeURIComponent(SUPABASE_KEY)}`;

function send(fields: Record<string, string>) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  // A form-encoded beacon is a "simple" request: one call, no CORS preflight, and it
  // still goes out when the visitor is leaving the page (e.g. tapping WhatsApp).
  const body = new URLSearchParams(fields);
  if (navigator.sendBeacon?.(endpoint, body)) return;
  fetch(endpoint, { method: "POST", body, keepalive: true }).catch(() => {});
}

function classify(href: string): EventType | null {
  if (href.startsWith("tel:")) return "call";
  if (href.startsWith("mailto:")) return "email";
  try {
    const host = new URL(href).hostname.replace(/^www\./, "");
    if (host === "wa.me" || host.endsWith("whatsapp.com")) return "whatsapp";
    if (host.includes("airbnb.")) return "airbnb";
    if (host === "instagram.com") return "instagram";
    if (host.startsWith("google.") && href.includes("/maps/dir")) return "directions";
  } catch {
    return null;
  }
  return null;
}

/**
 * Counts page views and taps on WhatsApp, call, Airbnb, email, directions and
 * Instagram links for the analytics page in the admin portal. Cookieless: the
 * database keeps a daily-rotating hash instead of anything that identifies people.
 */
export function Analytics() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (/^\/(admin|api)(\/|$)/.test(pathname)) return;
    const fields: Record<string, string> = { p_type: "view", p_path: pathname };
    if (first.current) {
      first.current = false;
      // Where the visitor came from only matters on the first page they open.
      if (document.referrer && new URL(document.referrer).host !== window.location.host) {
        fields.p_referrer = document.referrer;
      }
      const params = new URLSearchParams(window.location.search);
      for (const key of ["source", "medium", "campaign"]) {
        const value = params.get(`utm_${key}`);
        if (value) fields[`p_utm_${key}`] = value;
      }
    }
    send(fields);
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link) return;
      const type = classify((link as HTMLAnchorElement).href);
      if (type) send({ p_type: type, p_path: window.location.pathname });
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
