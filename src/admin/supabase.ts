"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";

let client: SupabaseClient | null = null;

/**
 * The browser's connection to Supabase, used only by the admin portal. Every
 * read and write goes straight from the browser to Supabase and is checked there
 * by row-level security, so the admin portal costs Vercel nothing to run.
 */
export function supabase() {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      storageKey: "nn-admin-auth",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}

/** Turns Supabase and network errors into something an owner can act on. */
export function errorMessage(error: unknown) {
  const message =
    error && typeof error === "object" && "message" in error ? String((error as { message: unknown }).message) : "";
  if (/duplicate key.*slug/i.test(message)) return "That web address is already used. Pick another.";
  if (/violates check constraint/i.test(message)) return "One of the fields is too long or not allowed. Check and try again.";
  if (/failed to fetch|network/i.test(message)) return "Couldn't reach the server. Check your connection and try again.";
  if (/jwt|not authorized|permission denied|row-level security/i.test(message)) {
    return "Your session has expired or this account can't do that. Sign in again.";
  }
  return message || "Something went wrong. Try again.";
}
