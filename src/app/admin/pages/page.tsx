import type { Metadata } from "next";
import { PageText } from "@/admin/page-text";

export const metadata: Metadata = { title: "Page text" };

export default function Page() {
  return <PageText />;
}
