// Takes an enquiry from the website form, saves it, and emails it to the
// addresses set in the admin portal (Team and email). Public: no login needed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

async function hashIp(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}|${SERVICE_KEY}`));
  return Array.from(new Uint8Array(digest).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Today in India, as 2026-12-03. */
function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function validDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function prettyDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

function whatsappLink(phone: string, message: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : "";
}

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f3f0;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#242529">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#242529;padding:18px 28px;color:#eeba3a;font-size:18px;font-weight:600">NumNum Stays</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 20px;font-size:20px;line-height:1.3;font-weight:600">${title}</h1>
${body}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#8a8990">Sent by the enquiry form on the NumNum Stays website</p>
</td></tr></table></body></html>`;
}

const button = (href: string, label: string, primary = true) =>
  `<a href="${escapeHtml(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;${
    primary ? "background:#eeba3a;color:#242529" : "background:#ffffff;color:#242529;border:1px solid #d9d8de"
  }">${escapeHtml(label)}</a>`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Send the form with POST." }, 405);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return reply({ error: "The form didn't arrive properly. Please try again." }, 400);
  }

  // Bots fill the hidden field, or send the form faster than a person can type. Act as if it worked.
  if (text(input.website, 200) || (typeof input.elapsed === "number" && input.elapsed < 2000)) {
    return reply({ ok: true });
  }

  const name = text(input.name, 80);
  const phone = text(input.phone, 30);
  const email = text(input.email, 120).toLowerCase();
  const message = text(input.message, 2000);
  const checkIn = validDate(input.checkIn);
  const checkOut = validDate(input.checkOut);
  const guests = typeof input.guests === "number" && Number.isInteger(input.guests) ? input.guests : null;

  if (!name) return reply({ error: "Please add your name." }, 400);
  if (!phone && !email) return reply({ error: "Please add a phone number or an email, so we can reply." }, 400);
  if (phone && phone.replace(/\D/g, "").length < 7) return reply({ error: "That phone number looks too short." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "That email address doesn't look right." }, 400);
  if (guests !== null && (guests < 1 || guests > 50)) return reply({ error: "Guests should be between 1 and 50." }, 400);
  // A day's grace either side of midnight, whatever time zone the guest is in.
  const yesterday = new Date(Date.parse(`${todayInIndia()}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  if (checkIn && checkIn < yesterday) return reply({ error: "The check-in date is in the past." }, 400);
  if (checkIn && checkOut && checkOut <= checkIn) return reply({ error: "Checkout should be after check-in." }, 400);

  const ipHash = await hashIp(req);
  const since = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const [recent, today] = await Promise.all([
    db.from("nn_enquiries").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since(10)),
    db.from("nn_enquiries").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since(24 * 60)),
  ]);
  if ((recent.count ?? 0) >= 3 || (today.count ?? 0) >= 10) {
    return reply({ error: "You've sent a few enquiries already. Please message us on WhatsApp instead." }, 429);
  }

  let stayId: string | null = null;
  let stayName = "";
  if (typeof input.stayId === "string" && /^[0-9a-f-]{36}$/i.test(input.stayId)) {
    const { data } = await db.from("nn_stays").select("id, name, unit").eq("id", input.stayId).eq("published", true).maybeSingle();
    if (data) {
      stayId = data.id;
      stayName = data.unit ? `${data.name} (${data.unit})` : data.name;
    }
  }

  const { data: saved, error: saveError } = await db
    .from("nn_enquiries")
    .insert({
      stay_id: stayId,
      stay_name: stayName,
      name,
      phone,
      email,
      check_in: checkIn,
      check_out: checkOut,
      guests,
      message,
      ip_hash: ipHash,
    })
    .select("id")
    .single();
  if (saveError) {
    console.error("enquiry insert failed", saveError.message);
    return reply({ error: "Something went wrong on our side. Please message us on WhatsApp instead." }, 500);
  }

  // The enquiry is saved; the email is a bonus. A failed email never fails the form.
  try {
    const { data: config } = await db.from("nn_config").select("notify_emails, email_from, site_url").eq("id", 1).maybeSingle();
    const key = Deno.env.get("RESEND_API_KEY");
    const to = (config?.notify_emails ?? []) as string[];
    if (key && config?.email_from && to.length > 0) {
      const site = (config.site_url || "https://numnumstays.com").replace(/\/$/, "");
      const nights =
        checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000) : 0;
      const rows: Array<[string, string]> = [
        ["Stay", stayName || "General enquiry"],
        ["Check-in", checkIn ? prettyDate(checkIn) : "Not given"],
        ["Checkout", checkOut ? `${prettyDate(checkOut)}${nights > 0 ? ` (${nights} ${nights === 1 ? "night" : "nights"})` : ""}` : "Not given"],
        ["Guests", guests ? String(guests) : "Not given"],
        ["Phone", phone || "Not given"],
        ["Email", email || "Not given"],
      ];
      const greeting = `Hi ${name.split(" ")[0]}, thanks for your enquiry${stayName ? ` about ${stayName}` : ""} at NumNum Stays.`;
      const whatsapp = phone ? whatsappLink(phone, greeting) : "";
      const html = layout(
        `Enquiry from ${escapeHtml(name)}`,
        `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;font-size:15px;line-height:1.5">
${rows
  .map(
    ([label, value]) =>
      `<tr><td style="padding:6px 16px 6px 0;color:#5f5e65;white-space:nowrap;vertical-align:top">${label}</td><td style="padding:6px 0">${escapeHtml(value)}</td></tr>`,
  )
  .join("\n")}
</table>
${message ? `<p style="margin:20px 0 0;padding:14px 16px;background:#f6f5f8;border-radius:10px;font-size:15px;line-height:1.55;white-space:pre-wrap">${escapeHtml(message)}</p>` : ""}
<p style="margin:24px 0 0">${whatsapp ? button(whatsapp, "Reply on WhatsApp") : ""}${button(`${site}/admin/enquiries`, "Open enquiries", !whatsapp)}</p>
${email ? `<p style="margin:12px 0 0;font-size:13px;color:#5f5e65">Reply to this email to answer ${escapeHtml(name.split(" ")[0])} directly.</p>` : ""}`,
      );
      const plain = [
        `Enquiry from ${name}`,
        "",
        ...rows.map(([label, value]) => `${label}: ${value}`),
        ...(message ? ["", message] : []),
        "",
        `Open enquiries: ${site}/admin/enquiries`,
      ].join("\n");

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: config.email_from,
          to,
          subject: `Enquiry from ${name}${stayName ? ` for ${stayName}` : ""}`,
          html,
          text: plain,
          ...(email ? { reply_to: email } : {}),
        }),
      });
      if (response.ok) {
        await db.from("nn_enquiries").update({ email_sent: true }).eq("id", saved.id);
      } else {
        console.error("enquiry email failed", response.status, await response.text());
      }
    }
  } catch (error) {
    console.error("enquiry email failed", error instanceof Error ? error.message : String(error));
  }

  return reply({ ok: true });
});
