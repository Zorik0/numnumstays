import { revalidateTag } from "next/cache";
import { CONTENT_TAG } from "@/lib/content";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/site";

// The admin portal calls this after every save. It marks the cached site content
// as stale, so each page is rebuilt the next time someone opens it. This is the
// only server function the site has: everything else is static or runs in the browser.
export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401 });

  // Supabase checks the token and whether it belongs to an admin, in one call.
  const check = await fetch(`${SUPABASE_URL}/rest/v1/rpc/nn_is_admin`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!check?.ok || (await check.json()) !== true) {
    return Response.json({ error: "Only admins can publish changes" }, { status: 403 });
  }

  revalidateTag(CONTENT_TAG, { expire: 0 });
  return Response.json({ revalidated: true });
}
