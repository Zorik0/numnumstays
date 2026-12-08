import { preconnect } from "react-dom";
import { SiteChrome } from "@/components/site-chrome";
import { SUPABASE_URL } from "@/lib/site";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  // Every photo comes from Supabase Storage: open that connection while the page is still arriving.
  if (SUPABASE_URL) preconnect(SUPABASE_URL);
  return <SiteChrome>{children}</SiteChrome>;
}
