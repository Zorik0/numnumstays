"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/cn";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";
import { useAuth } from "./app";
import { errorMessage, supabase } from "./supabase";
import { btn, ErrorNote, Spinner, TextField } from "./ui";

function AuthFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-end gap-3">
          <span className="inline-flex rounded-lg bg-ink p-2.5">
            <Wordmark className="h-10 w-auto text-mustard" />
          </span>
          <span className="pb-1 text-muted">Admin</span>
        </div>
        <div className="rounded-2xl border border-ink/[0.08] bg-white p-6">
          <h1 className="text-xl font-medium">{title}</h1>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Asks the nn-admin function to email a link for setting a new password. */
export async function requestPasswordEmail(email: string) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/nn-admin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify({ action: "reset", email, origin: window.location.origin }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Couldn't send the email. Try again in a minute.");
  }
}

export function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const auth = useAuth();
  const [mode, setMode] = useState<"password" | "forgot" | "sent">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const next = params.get("next")?.startsWith("/admin") ? params.get("next")! : "/admin";

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: signInError } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setBusy(false);
      setError(
        /invalid login credentials/i.test(signInError.message)
          ? "That email and password don't match. Check them, or set a new password."
          : errorMessage(signInError),
      );
      return;
    }
    await auth.refresh();
    router.replace(next);
  }

  async function sendLink(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordEmail(email.trim());
      setMode("sent");
    } catch (sendError) {
      setError(errorMessage(sendError));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "sent") {
    return (
      <AuthFrame title="Check your email">
        <p className="text-muted">
          If {email} is on the team, a link to set a new password is on its way. It works once and expires after an hour.
        </p>
        <button type="button" className={cn(btn.secondary, "mt-5 w-full")} onClick={() => setMode("password")}>
          Back to sign in
        </button>
      </AuthFrame>
    );
  }

  if (mode === "forgot") {
    return (
      <AuthFrame title="Set a new password">
        <form onSubmit={sendLink} className="space-y-4">
          <p className="text-sm text-muted">We&apos;ll email you a link to choose a new password.</p>
          <TextField label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <button type="submit" className={cn(btn.primary, "w-full")} disabled={busy}>
            {busy ? <Spinner /> : null}
            Email me a link
          </button>
          <button type="button" className={cn(btn.quiet, "w-full")} onClick={() => setMode("password")}>
            Back to sign in
          </button>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Sign in">
      <form onSubmit={signIn} className="space-y-4">
        <TextField label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" required />
        <TextField
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
        />
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <button type="submit" className={cn(btn.primary, "w-full")} disabled={busy}>
          {busy ? <Spinner /> : null}
          Sign in
        </button>
        <button type="button" className={cn(btn.quiet, "w-full")} onClick={() => setMode("forgot")}>
          Forgot your password?
        </button>
      </form>
    </AuthFrame>
  );
}

export function ResetPage() {
  const router = useRouter();
  const params = useSearchParams();
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tokenHash = params.get("token_hash");
  const invited = params.get("invite") === "1";

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== repeat) return setError("The two passwords don't match.");
    setBusy(true);
    const client = supabase();
    let { data } = await client.auth.getSession();
    if (!data.session && tokenHash) {
      const { error: verifyError } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      if (verifyError) {
        setBusy(false);
        setError("This link has expired or was already used. Ask for a new one from the sign-in page.");
        return;
      }
      ({ data } = await client.auth.getSession());
    }
    if (!data.session) {
      setBusy(false);
      setError("This link is missing its code. Open it from the email again, or ask for a new one.");
      return;
    }
    const { error: updateError } = await client.auth.updateUser({ password });
    if (updateError) {
      setBusy(false);
      setError(
        /different from the old/i.test(updateError.message)
          ? "Choose a password you haven't used here before."
          : errorMessage(updateError),
      );
      return;
    }
    await auth.refresh();
    router.replace("/admin");
  }

  return (
    <AuthFrame title={invited ? "Welcome. Choose your password" : "Choose a new password"}>
      <form onSubmit={save} className="space-y-4">
        <TextField
          label="New password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint="At least 8 characters"
          required
        />
        <TextField
          label="Type it again"
          type="password"
          value={repeat}
          onChange={setRepeat}
          autoComplete="new-password"
          required
        />
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <button type="submit" className={cn(btn.primary, "w-full")} disabled={busy}>
          {busy ? <Spinner /> : null}
          Save password and sign in
        </button>
      </form>
    </AuthFrame>
  );
}
