import type { Metadata } from "next";
import { AdminApp } from "@/admin/app";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

// Every admin page is a static shell that loads its data in the browser straight
// from Supabase, so using the admin portal never runs anything on Vercel.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminApp>{children}</AdminApp>;
}
