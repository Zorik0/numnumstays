import type { Metadata } from "next";
import { Analytics } from "@/admin/analytics";

export const metadata: Metadata = { title: "Analytics" };

export default function Page() {
  return <Analytics />;
}
