"use client";

import { useCallback, useEffect, useState } from "react";
import { Send, UserPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";
import { useAdmin } from "./app";
import { errorMessage, supabase } from "./supabase";
import type { AdminRow, ConfigRow } from "./types";
import {
  btn,
  Card,
  ErrorNote,
  formatDate,
  ListEditor,
  LoadingBlock,
  Modal,
  PageHeader,
  Spinner,
  TextField,
  useConfirm,
  useNotice,
} from "./ui";

/** Calls the nn-admin Edge Function, which does the few things that need Supabase's service key. */
export async function adminAction<T = { ok: true }>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/nn-admin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ action, origin: window.location.origin, ...payload }),
  });
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Try again.");
  return body;
}

export function Team() {
  const auth = useAdmin();
  const notice = useNotice();
  const confirm = useConfirm();
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [config, setConfig] = useState<ConfigRow | null>(null);
  const [error, setError] = useState("");
  const [inviting, setInviting] = useState(false);

  const load = useCallback(() => {
    const db = supabase();
    return Promise.all([
      db.from("nn_admins").select("user_id, email, name, created_at").order("created_at"),
      db.from("nn_config").select("notify_emails, email_from, site_url").eq("id", 1).maybeSingle(),
    ]).then(([adminResult, configResult]) => {
      const failure = adminResult.error ?? configResult.error;
      if (failure) return setError(errorMessage(failure));
      setAdmins(adminResult.data as AdminRow[]);
      setConfig((configResult.data as ConfigRow) ?? { notify_emails: [], email_from: "", site_url: "" });
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(admin: AdminRow) {
    const ok = await confirm({
      title: `Remove ${admin.name || admin.email}?`,
      body: "They won't be able to sign in to the admin portal any more. You can invite them again later.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    try {
      await adminAction("remove", { userId: admin.user_id });
      setAdmins((list) => list?.filter((item) => item.user_id !== admin.user_id) ?? null);
      notice(`${admin.email} removed`);
    } catch (removeError) {
      notice(errorMessage(removeError), "error");
    }
  }

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!admins || !config) return <LoadingBlock />;

  return (
    <>
      <PageHeader title="Team and email" description="Who can edit the site, and where enquiry emails go." />
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <div className="space-y-6">
          <Card
            title="People who can edit the site"
            actions={
              <button type="button" className={btn.secondary} onClick={() => setInviting(true)}>
                <UserPlus className="size-4" aria-hidden="true" />
                Invite someone
              </button>
            }
          >
            <ul className="-my-2 divide-y divide-ink/[0.06]">
              {admins.map((admin) => {
                const me = admin.user_id === auth.admin.user_id;
                return (
                  <li key={admin.user_id} className="flex items-center gap-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {admin.name || admin.email}
                        {me ? <span className="font-normal text-muted"> (you)</span> : null}
                      </p>
                      <p className="truncate text-sm text-muted">
                        {admin.name ? `${admin.email} · ` : ""}added {formatDate(admin.created_at)}
                      </p>
                    </div>
                    {me ? null : (
                      <button type="button" className={btn.quiet} onClick={() => remove(admin)}>
                        Remove
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          <MyAccount />
        </div>
        <EmailSettings config={config} onSaved={setConfig} />
      </div>
      <Modal open={inviting} onClose={() => setInviting(false)} title="Invite someone">
        <InviteForm
          onInvited={(admin) => {
            setInviting(false);
            setAdmins((list) => [...(list ?? []).filter((item) => item.user_id !== admin.user_id), admin]);
          }}
        />
      </Modal>
    </>
  );
}

function InviteForm({ onInvited }: { onInvited: (admin: AdminRow) => void }) {
  const notice = useNotice();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await adminAction<{ admin: AdminRow }>("invite", { email: email.trim(), name: name.trim() });
      notice(`Invitation sent to ${email.trim()}`);
      onInvited(result.admin);
    } catch (inviteError) {
      setError(errorMessage(inviteError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={invite} className="space-y-4">
      <TextField label="Email" type="email" value={email} onChange={setEmail} required maxLength={120} />
      <TextField label="Name" value={name} onChange={setName} maxLength={80} optional />
      <p className="text-sm text-muted">
        They get an email with a link to choose a password. Everyone on the team can change everything, including who&apos;s
        on the team.
      </p>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex justify-end">
        <button type="submit" className={btn.primary} disabled={busy}>
          {busy ? <Spinner /> : <Send className="size-4" aria-hidden="true" />}
          Send invitation
        </button>
      </div>
    </form>
  );
}

function MyAccount() {
  const auth = useAdmin();
  const notice = useNotice();
  const [name, setName] = useState(auth.admin.name);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"name" | "password" | null>(null);

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    setBusy("name");
    const { error } = await supabase().from("nn_admins").update({ name: name.trim() }).eq("user_id", auth.admin.user_id);
    setBusy(null);
    if (error) return notice(errorMessage(error), "error");
    notice("Name saved");
    auth.refresh();
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) return notice("Use at least 8 characters.", "error");
    setBusy("password");
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(null);
    if (error) return notice(errorMessage(error), "error");
    setPassword("");
    notice("Password changed");
  }

  return (
    <Card title="Your account" description={auth.admin.email}>
      <div className="space-y-6">
        <form onSubmit={saveName} className="flex items-end gap-2">
          <TextField label="Your name" value={name} onChange={setName} maxLength={80} className="flex-1" />
          <button type="submit" className={btn.secondary} disabled={busy !== null || name.trim() === auth.admin.name}>
            {busy === "name" ? <Spinner /> : null}
            Save
          </button>
        </form>
        <form onSubmit={savePassword} className="flex items-end gap-2">
          <TextField
            label="New password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            hint="At least 8 characters"
            className="flex-1"
          />
          <button type="submit" className={cn(btn.secondary, "mb-[1.625rem]")} disabled={busy !== null || !password}>
            {busy === "password" ? <Spinner /> : null}
            Change
          </button>
        </form>
      </div>
    </Card>
  );
}

function EmailSettings({ config, onSaved }: { config: ConfigRow; onSaved: (config: ConfigRow) => void }) {
  const notice = useNotice();
  const [recipients, setRecipients] = useState(config.notify_emails);
  const [from, setFrom] = useState(config.email_from);
  const [siteUrl, setSiteUrl] = useState(config.site_url);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const dirty =
    JSON.stringify(recipients) !== JSON.stringify(config.notify_emails) || from !== config.email_from || siteUrl !== config.site_url;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const list = recipients.map((item) => item.trim().toLowerCase()).filter(Boolean);
    if (list.some((item) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item))) {
      return notice("One of the email addresses doesn't look right.", "error");
    }
    if (from && !/<[^\s@]+@[^\s@]+>$|^[^\s@]+@[^\s@]+$/.test(from.trim())) {
      return notice("Write the sender like: NumNum Stays <hello@yourdomain.com>", "error");
    }
    const url = siteUrl.trim().replace(/\/$/, "");
    if (url && !/^https:\/\/[^\s/]+$/.test(url)) return notice("The site address should look like https://numnumstays.com", "error");
    setBusy("save");
    const next = { notify_emails: list, email_from: from.trim(), site_url: url };
    const { error } = await supabase().from("nn_config").update(next).eq("id", 1);
    setBusy(null);
    if (error) return notice(errorMessage(error), "error");
    setRecipients(list);
    onSaved(next);
    notice("Email settings saved");
  }

  async function test() {
    setBusy("test");
    try {
      const result = await adminAction<{ sentTo: string[] }>("test");
      notice(`Test email sent to ${result.sentTo.join(", ")}`);
    } catch (testError) {
      notice(errorMessage(testError), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card title="Email" description="Enquiry alerts, invitations and password emails are sent through Resend.">
      <form onSubmit={save} className="space-y-6">
        <ListEditor
          label="Send enquiry alerts to"
          hint="Everyone here gets an email for each enquiry"
          items={recipients}
          onChange={setRecipients}
          addLabel="Add an address"
          placeholder="name@example.com"
          maxLength={120}
        />
        <TextField
          label="Sent from"
          value={from}
          onChange={setFrom}
          maxLength={120}
          hint="Its domain has to be verified in Resend, or emails won't send"
        />
        <TextField
          label="Site address"
          type="url"
          value={siteUrl}
          onChange={setSiteUrl}
          maxLength={120}
          hint="Used for the links in emails, like https://numnumstays.com"
        />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={btn.secondary} onClick={test} disabled={busy !== null || dirty}>
            {busy === "test" ? <Spinner /> : null}
            Send a test email
          </button>
          <button type="submit" className={btn.primary} disabled={busy !== null || !dirty}>
            {busy === "save" ? <Spinner /> : null}
            Save
          </button>
        </div>
      </form>
    </Card>
  );
}
