// The few admin jobs that need Supabase's service key:
//   reset  - email a password link to an admin (public, never says whether the email is known)
//   invite - give someone admin access and email them a link to choose a password
//   remove - take admin access away from someone else
//   test   - send a test email to the enquiry addresses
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

class Problem extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Config = { notify_emails: string[]; email_from: string; site_url: string };

async function config(): Promise<Config> {
  const { data } = await db.from("nn_config").select("notify_emails, email_from, site_url").eq("id", 1).maybeSingle();
  return (data as Config) ?? { notify_emails: [], email_from: "", site_url: "" };
}

/** Links in emails only ever point at the site itself, never at an address a request made up. */
function linkBase(origin: unknown, settings: Config) {
  const site = (settings.site_url || "https://numnumstays.com").replace(/\/$/, "");
  const allowed = new Set([site, "https://numnumstays.com", "https://www.numnumstays.com", "http://localhost:3000"]);
  return typeof origin === "string" && allowed.has(origin) ? origin : site;
}

async function hashIp(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}|${SERVICE_KEY}`));
  return Array.from(new Uint8Array(digest).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** True when `key` was used `max` times in the last `minutes`; otherwise counts this use. */
async function overLimit(key: string, max: number, minutes: number) {
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const { count } = await db.from("nn_rate_limits").select("key", { count: "exact", head: true }).eq("key", key).gte("created_at", since);
  if ((count ?? 0) >= max) return true;
  await db.from("nn_rate_limits").insert({ key });
  if (Math.random() < 0.05) {
    await db.from("nn_rate_limits").delete().lt("created_at", new Date(Date.now() - 2 * 86_400_000).toISOString());
  }
  return false;
}

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f3f0;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#242529">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#242529;padding:18px 28px;color:#eeba3a;font-size:18px;font-weight:600">NumNum Stays</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.55">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;font-weight:600">${title}</h1>
${body}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#8a8990">Sent by the NumNum Stays website</p>
</td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#eeba3a;color:#242529;text-decoration:none;font-weight:600">${escapeHtml(label)}</a></p>`;

async function sendEmail(settings: Config, message: { to: string[]; subject: string; html: string; text: string }) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Problem("Email isn't set up yet: the Resend key is missing.", 503);
  if (!settings.email_from) throw new Problem("Add a sender address in Team and email first.", 400);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: settings.email_from, ...message }),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("email failed", response.status, detail);
    let reason = "";
    try {
      reason = (JSON.parse(detail) as { message?: string }).message ?? "";
    } catch {
      // Not JSON; the status is enough.
    }
    throw new Problem(`The email didn't send${reason ? `: ${reason}` : ""}.`, 502);
  }
}

/** A one-time link that signs the person in on /admin/reset so they can choose a password. */
async function passwordLink(email: string, base: string, invite: boolean) {
  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email });
  if (error || !data.properties?.hashed_token) throw new Problem("Couldn't make the sign-in link. Try again.", 500);
  return `${base}/admin/reset?token_hash=${encodeURIComponent(data.properties.hashed_token)}${invite ? "&invite=1" : ""}`;
}

async function callerAdmin(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Problem("Sign in first.", 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Problem("Your sign-in has expired. Sign in again.", 401);
  const { data: row } = await db.from("nn_admins").select("user_id, email, name").eq("user_id", data.user.id).maybeSingle();
  if (!row) throw new Problem("Only admins can do this.", 403);
  return row as { user_id: string; email: string; name: string };
}

async function reset(req: Request, input: Record<string, unknown>) {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  if (!EMAIL.test(email)) throw new Problem("Enter the email address you sign in with.");
  if (await overLimit(`reset-ip:${await hashIp(req)}`, 10, 60)) {
    throw new Problem("Too many tries. Wait a few minutes and try again.", 429);
  }
  // Only admins get an email, at most three an hour, and the answer is the same either way.
  const { data: admin } = await db.from("nn_admins").select("user_id, email").eq("email", email).maybeSingle();
  if (!admin || (await overLimit(`reset:${email}`, 3, 60))) return { ok: true };
  const settings = await config();
  const link = await passwordLink(email, linkBase(input.origin, settings), false);
  await sendEmail(settings, {
    to: [email],
    subject: "Reset your NumNum Stays admin password",
    html: layout(
      "Choose a new password",
      `<p style="margin:0">Someone asked to reset the password for ${escapeHtml(email)}. If it was you, use the button below.</p>
${button(link, "Choose a new password")}
<p style="margin:0;color:#5f5e65;font-size:13px">The link works once and expires in an hour. If you didn't ask for it, ignore this email and your password stays the same.</p>`,
    ),
    text: `Someone asked to reset the password for ${email}. To choose a new one, open this link (it works once and expires in an hour):\n\n${link}\n\nIf you didn't ask for it, ignore this email.`,
  });
  return { ok: true };
}

async function invite(req: Request, input: Record<string, unknown>) {
  const caller = await callerAdmin(req);
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 120) : "";
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  if (!EMAIL.test(email)) throw new Problem("That email address doesn't look right.");
  if (await overLimit(`invite:${caller.user_id}`, 20, 60)) throw new Problem("That's a lot of invitations. Try again in an hour.", 429);

  let { data: userId } = await db.rpc("nn_user_id_by_email", { p_email: email });
  if (!userId) {
    const { data: created, error } = await db.auth.admin.createUser({ email, email_confirm: true });
    if (error || !created.user) throw new Problem(`Couldn't add ${email}. ${error?.message ?? ""}`.trim(), 500);
    userId = created.user.id;
  }

  const { data: existing } = await db.from("nn_admins").select("user_id, email, name, created_at").eq("user_id", userId).maybeSingle();
  const { data: admin, error: saveError } = existing
    ? { data: existing, error: null }
    : await db.from("nn_admins").insert({ user_id: userId, email, name }).select("user_id, email, name, created_at").single();
  if (saveError || !admin) throw new Problem("Couldn't give them access. Try again.", 500);

  const settings = await config();
  const base = linkBase(input.origin, settings);
  const link = await passwordLink(email, base, true);
  const who = caller.name && caller.name !== "NumNum Stays" ? caller.name : caller.email;
  await sendEmail(settings, {
    to: [email],
    subject: "You can now edit the NumNum Stays website",
    html: layout(
      name ? `Hello ${escapeHtml(name.split(" ")[0])}` : "Hello",
      `<p style="margin:0">${escapeHtml(who)} gave you access to the NumNum Stays admin, where you can change the website: stays, photos, page text and contact details.</p>
${button(link, "Choose a password")}
<p style="margin:0;color:#5f5e65;font-size:13px">The link works once and expires in an hour. After that, go to ${escapeHtml(base)}/admin/login and use “Forgot your password?” with this email address.</p>`,
    ),
    text: `${who} gave you access to the NumNum Stays admin. Choose a password with this link (it works once and expires in an hour):\n\n${link}\n\nAfter that, sign in at ${base}/admin/login`,
  });
  return { admin };
}

async function remove(req: Request, input: Record<string, unknown>) {
  const caller = await callerAdmin(req);
  const userId = typeof input.userId === "string" ? input.userId : "";
  if (!userId) throw new Problem("Pick someone to remove.");
  if (userId === caller.user_id) throw new Problem("You can't remove yourself. Ask someone else on the team.");
  // Their login stays (it may be used elsewhere); only the admin access goes.
  const { error } = await db.from("nn_admins").delete().eq("user_id", userId);
  if (error) throw new Problem("Couldn't remove them. Try again.", 500);
  return { ok: true };
}

async function test(req: Request) {
  const caller = await callerAdmin(req);
  if (await overLimit(`test:${caller.user_id}`, 5, 60)) throw new Problem("Five test emails an hour is the limit. Try later.", 429);
  const settings = await config();
  const to = settings.notify_emails ?? [];
  if (to.length === 0) throw new Problem("Add at least one address to send enquiry alerts to.");
  await sendEmail(settings, {
    to,
    subject: "Test email from the NumNum Stays website",
    html: layout(
      "Email is working",
      `<p style="margin:0">This is a test sent from the admin portal by ${escapeHtml(caller.email)}. Enquiries from the website will arrive at this address.</p>`,
    ),
    text: `Email is working. This is a test sent from the admin portal by ${caller.email}. Enquiries from the website will arrive at this address.`,
  });
  return { sentTo: to };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return reply({ error: "The request didn't arrive properly. Try again." }, 400);
  }
  try {
    switch (input.action) {
      case "reset":
        return reply(await reset(req, input));
      case "invite":
        return reply(await invite(req, input));
      case "remove":
        return reply(await remove(req, input));
      case "test":
        return reply(await test(req));
      default:
        return reply({ error: "Unknown action." }, 400);
    }
  } catch (error) {
    if (error instanceof Problem) return reply({ error: error.message }, error.status);
    console.error("nn-admin failed", error instanceof Error ? error.message : String(error));
    return reply({ error: "Something went wrong. Try again in a minute." }, 500);
  }
});
