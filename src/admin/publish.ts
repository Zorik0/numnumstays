"use client";

import { supabase } from "./supabase";

let timer: ReturnType<typeof setTimeout> | undefined;
let waiting: Array<(ok: boolean) => void> = [];

async function run() {
  const resolvers = waiting;
  waiting = [];
  let ok = false;
  try {
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      const response = await fetch("/api/revalidate", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
      ok = response.ok;
    }
  } catch {
    ok = false;
  }
  for (const resolve of resolvers) resolve(ok);
}

/**
 * Tells the site that content changed, so pages are rebuilt on their next visit.
 * Calls made close together (like several photo uploads) are sent as one.
 */
export function publishChanges({ wait = 600 }: { wait?: number } = {}) {
  return new Promise<boolean>((resolve) => {
    waiting.push(resolve);
    clearTimeout(timer);
    timer = setTimeout(run, wait);
  });
}
