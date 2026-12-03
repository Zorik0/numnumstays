// Reads the whole site (text, categories, published stays and photos) in one request.
// The response is cached until the admin portal saves something and calls /api/revalidate,
// so visitors never cause a database call: pages are served from Vercel's cache.
import { cache } from "react";
import { withDefaults, type Content } from "./content-types";
import { countWord, SUPABASE_KEY, SUPABASE_URL } from "./site";

export const CONTENT_TAG = "nn-content";

export const getContent = cache(async (): Promise<Content> => {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/nn_public_content`, {
    headers: { apikey: SUPABASE_KEY },
    cache: "force-cache",
    next: { tags: [CONTENT_TAG] },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Could not load the site content (${response.status})`);
  const raw = (await response.json()) as Content;
  return {
    settings: withDefaults(raw.settings),
    categories: raw.categories ?? [],
    stays: raw.stays ?? [],
  };
});

export function findStay(content: Content, slug: string) {
  return content.stays.find((stay) => stay.slug === slug);
}

/** The stay that used to live at this address, if its slug was changed. */
export function findRenamedStay(content: Content, slug: string) {
  return content.stays.find((stay) => stay.oldSlugs.includes(slug));
}

/** Placeholder values that text from the admin portal can use. */
export function siteTokens(content: Content) {
  const { business } = content.settings;
  return {
    checkin: business.checkIn,
    checkout: business.checkOut,
    count: countWord(content.stays.length),
    phone: business.phones[0] ?? "",
  };
}
