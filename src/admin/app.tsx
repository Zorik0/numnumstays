"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  BarChart3,
  BedDouble,
  Building2,
  ExternalLink,
  FileText,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/cn";
import { supabase } from "./supabase";
import type { AdminRow } from "./types";
import { btn, ConfirmProvider, LoadingBlock, NoticeProvider } from "./ui";

type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "not-admin"; session: Session }
  | { status: "ready"; session: Session; admin: AdminRow };

type AuthContextValue = AuthState & {
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  newEnquiries: number;
  setNewEnquiries: (count: number) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth must be used inside the admin portal");
  return value;
}

/** For pages that only render once signed in as an admin. */
export function useAdmin() {
  const auth = useAuth();
  if (auth.status !== "ready") throw new Error("Not signed in");
  return auth;
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const [newEnquiries, setNewEnquiries] = useState(0);
  const userId = useRef<string | null>(null);

  const load = useCallback(async (session: Session | null) => {
    if (!session) {
      userId.current = null;
      setState({ status: "signed-out" });
      return;
    }
    userId.current = session.user.id;
    const { data } = await supabase()
      .from("nn_admins")
      .select("user_id, email, name, created_at")
      .eq("user_id", session.user.id)
      .maybeSingle();
    setState(data ? { status: "ready", session, admin: data as AdminRow } : { status: "not-admin", session });
    if (data) {
      const { count } = await supabase()
        .from("nn_enquiries")
        .select("id", { count: "exact", head: true })
        .eq("status", "new");
      setNewEnquiries(count ?? 0);
    }
  }, []);

  useEffect(() => {
    const client = supabase();
    client.auth.getSession().then(({ data }) => load(data.session));
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") load(null);
      else if (event === "SIGNED_IN" && session?.user.id !== userId.current) load(session);
      else if (session && event === "TOKEN_REFRESHED") {
        setState((current) => (current.status === "ready" ? { ...current, session } : current));
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase().auth.getSession();
    await load(data.session);
  }, [load]);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
  }, []);

  return (
    <AuthContext value={{ ...state, refresh, signOut, newEnquiries, setNewEnquiries }}>{children}</AuthContext>
  );
}

const nav = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/stays", label: "Stays", icon: BedDouble },
  { href: "/admin/categories", label: "Categories", icon: Layers },
  { href: "/admin/pages", label: "Page text", icon: FileText },
  { href: "/admin/business", label: "Business details", icon: Building2 },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/team", label: "Team and email", icon: Users },
];

const publicPaths = ["/admin/login", "/admin/reset"];

export function AdminApp({ children }: { children: React.ReactNode }) {
  return (
    <NoticeProvider>
      <ConfirmProvider>
        <AuthProvider>
          <Gate>{children}</Gate>
        </AuthProvider>
      </ConfirmProvider>
    </NoticeProvider>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = publicPaths.some((path) => pathname.startsWith(path));

  useEffect(() => {
    if (!isPublic && auth.status === "signed-out") {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.status, isPublic, pathname, router]);

  if (isPublic) {
    return <div className="flex flex-1 flex-col bg-paper">{children}</div>;
  }
  if (auth.status === "loading" || auth.status === "signed-out") {
    return (
      <div className="flex flex-1 items-center justify-center bg-paper">
        <LoadingBlock label="Opening the admin portal" />
      </div>
    );
  }
  if (auth.status === "not-admin") {
    return (
      <div className="flex flex-1 items-center justify-center bg-paper p-6">
        <div className="max-w-sm rounded-2xl border border-ink/[0.08] bg-white p-6">
          <h1 className="text-lg font-medium">This account can&apos;t edit the site</h1>
          <p className="mt-2 text-muted">
            {auth.session.user.email} isn&apos;t on the team. Ask an admin to invite you from Team and email.
          </p>
          <button type="button" className={cn(btn.secondary, "mt-5")} onClick={auth.signOut}>
            Sign out
          </button>
        </div>
      </div>
    );
  }
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    menuRef.current?.close();
  }, [pathname]);

  return (
    <div className="flex flex-1 bg-paper">
      <aside className="on-ink sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-ink text-white lg:flex">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="on-ink sticky top-0 z-30 flex h-14 items-center justify-between bg-ink px-4 text-white lg:hidden">
          <Link href="/admin" aria-label="Admin overview" className="flex items-center gap-2.5">
            <Wordmark className="h-8 w-auto text-mustard" />
            <span className="text-sm text-white/70">Admin</span>
          </Link>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
            onClick={() => menuRef.current?.showModal()}
            aria-label="Open menu"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </header>
        <dialog
          ref={menuRef}
          aria-label="Menu"
          className="on-ink m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-ink p-0 text-white backdrop:bg-black/40 open:flex open:flex-col"
        >
          <div className="flex justify-end p-2">
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
              onClick={() => menuRef.current?.close()}
              aria-label="Close menu"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <SidebarContent />
        </dialog>

        <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 pb-16 pt-6 sm:px-8 sm:pt-10">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent() {
  const pathname = usePathname();
  const auth = useAdmin();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="hidden px-5 pb-6 pt-6 lg:block">
        <Link href="/admin" className="flex items-end gap-2.5" aria-label="Admin overview">
          <Wordmark className="h-11 w-auto text-mustard" />
          <span className="pb-0.5 text-sm text-white/60">Admin</span>
        </Link>
      </div>
      <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-lg px-3 text-[0.9375rem] transition-colors",
                    active
                      ? "bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
                      : "text-white/65 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  <Icon className={cn("size-[1.125rem] shrink-0", active ? "text-mustard" : "")} strokeWidth={1.5} aria-hidden="true" />
                  <span className="flex-1 truncate">{label}</span>
                  {href === "/admin/enquiries" && auth.newEnquiries > 0 ? (
                    <span className="text-xs tabular-nums text-mustard">{auth.newEnquiries} new</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex h-9 items-center gap-2.5 rounded-lg px-3 text-[0.9375rem] text-white/65 transition-colors hover:bg-white/[0.05] hover:text-white"
        >
          <ExternalLink className="size-[1.125rem]" strokeWidth={1.5} aria-hidden="true" />
          View the site
        </a>
      </nav>
      <div className="border-t border-white/[0.08] p-3">
        <div className="flex items-center gap-2 px-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-white">{auth.admin.name || auth.admin.email}</p>
            {auth.admin.name ? <p className="truncate text-xs text-white/50">{auth.admin.email}</p> : null}
          </div>
          <button
            type="button"
            onClick={auth.signOut}
            className="inline-flex size-9 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
